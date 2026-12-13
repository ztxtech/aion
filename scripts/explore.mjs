import { readFileSync, writeFileSync, renameSync, lstatSync, unlinkSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import { join } from 'node:path';

const file = '.aion/memory/explore.json';
const limits = { LIGHT: 2, MEDIUM: 3, FULL: 5 };

function check(ok, message) {
  if (!ok) throw new Error(message);
}

function field(input, key) {
  const value = input?.[key];
  check(typeof value === 'string' && value.trim(), `Missing ${key}`);
  return value.trim();
}

function wave(state, input, parent = null) {
  const observation = field(input, 'observation');
  const minimum = parent === null ? 3 : 2;
  check(Array.isArray(input.branches) && input.branches.length >= minimum, `Provide at least ${minimum} branches`);
  const hypotheses = new Set();
  const number = ++state.wave;
  for (const item of input.branches) {
    const branch_id = field(item, 'branch_id');
    const hypothesis = field(item, 'hypothesis');
    const key = hypothesis.toLowerCase().replace(/\s+/g, ' ');
    check(!hypotheses.has(key), 'Duplicate hypothesis');
    hypotheses.add(key);
    check(!state.branches.some(branch => branch.branch_id === branch_id), 'Duplicate branch_id');
    state.branches.push({ branch_id, parent, wave: number, observation, hypothesis,
      prediction: field(item, 'prediction'), status: 'pending', evidence: [] });
  }
}

function comparisonOf(input) {
  check(input && typeof input === 'object' && !Array.isArray(input), 'Expected comparison');
  const direction = field(input, 'direction');
  check(['minimize', 'maximize'].includes(direction), 'Invalid comparison direction');
  return { metric: field(input, 'metric'), direction, sample: field(input, 'sample'), evaluator: field(input, 'evaluator') };
}

function select(state, parent = null) {
  const { branches, comparison } = state;
  const peers = branches.filter(branch => branch.parent === parent);
  const pending = peers.filter(branch => branch.status === 'pending');
  if (pending.length) return { action: 'validate', mode: 'BFS', branches: pending };
  const ranked = peers.filter(item => item.status === 'supported').sort((left, right) =>
    comparison?.direction === 'minimize' ? left.score - right.score : right.score - left.score);
  const leaders = [];
  for (const branch of ranked) {
    if (leaders.length && branch.score !== leaders[0].score) break;
    const next = branches.some(item => item.parent === branch.branch_id)
      ? select(state, branch.branch_id)
      : { action: 'expand', mode: 'DFS', branch_id: branch.branch_id, wave: branch.wave };
    if (!next) continue;
    if (!comparison) return next;
    leaders.push({ branch_id: branch.branch_id, score: branch.score, next });
  }
  if (leaders.length > 1) {
    return { action: 'compare', branch_ids: leaders.map(item => item.branch_id), score: leaders[0].score,
      comparison, reason: 'Tie: submit a result with fresh comparison evidence or refute a tied branch' };
  }
  return leaders[0]?.next;
}

export function nextStep(state) {
  if (!state) return { action: 'start' };
  if (state.interrupted) return { action: 'resume' };
  const current = state.frontier;
  if (current.status === 'approved') return { action: 'complete' };
  if (current.externalDecision) return { action: 'resolve', decision: current.externalDecision };
  if (current.status === 'exhausted') return { action: 'reopen' };
  return select(state) ?? { action: 'review', reason: 'No viable branches' };
}

function frontier(status) {
  return { status, round: 1, stagnantRounds: 0, reports: [], externalDecision: null,
    bestValue: null, baselineValue: null, bestEvidence: null, direction: null };
}

function report(current, input) {
  check(current.reports.at(-1)?.round !== current.round, 'One report per round');
  const strategy = field(input, 'strategy');
  const evidence = field(input, 'evidence');
  const { value, direction } = input;
  let progress = !current.reports.some(previous => previous.evidence === evidence);
  if (value !== undefined) {
    check(Number.isFinite(value) && ['maximize', 'minimize'].includes(direction), 'Invalid metric');
    check(!current.direction || direction === current.direction, 'Metric direction changed');
    progress = progress && (current.bestValue === null ||
      (direction === 'maximize' ? value > current.bestValue : value < current.bestValue));
    if (progress) {
      current.direction = direction;
      current.baselineValue ??= value;
      current.bestValue = value;
    }
  }
  if (progress && (value !== undefined || current.bestValue === null)) current.bestEvidence = evidence;
  current.stagnantRounds = progress ? 0 : current.stagnantRounds + 1;
  current.reports.push({ round: current.round, strategy, evidence, ...(value === undefined ? {} : { value }), progress });
  if (input.externalDecision !== undefined) current.externalDecision = field(input, 'externalDecision');
}

function update(state, input) {
  const action = field(input, 'action');
  if (action === 'start') {
    const task_id = field(input, 'task_id');
    check(!state || state.task_id !== task_id, 'Task exists. Resume or reopen explicitly');
    const tier = input.tier ?? 'MEDIUM';
    check(typeof tier === 'string' && Object.hasOwn(limits, tier), 'Invalid tier');
    const max_rounds = input.max_rounds ?? 0;
    check(Number.isSafeInteger(max_rounds) && max_rounds >= 0, 'Invalid max_rounds');
    if (input.session !== undefined) check(typeof input.session === 'string' && /^[a-f0-9]{64}$/.test(input.session), 'Invalid session');
    const task = { task_id, tier, max_rounds, ...(input.session === undefined ? {} : { session: input.session }), generation: randomUUID(),
      wave: 0, branches: [], interrupted: false, frontier: frontier('inactive') };
    if (input.comparison !== undefined) task.comparison = comparisonOf(input.comparison);
    wave(task, input);
    return task;
  }
  check(state && input.task_id === state.task_id, 'Expected current task_id');
  const current = state.frontier;
  if (action === 'interrupt' || action === 'resume') {
    state.interrupted = action === 'interrupt';
    return state;
  }
  check(!state.interrupted, 'Interrupted. Resume explicitly');
  if (action === 'reopen') {
    check(!current.externalDecision, 'Resolve the pending decision first');
    state.generation = randomUUID();
    state.frontier = frontier('inactive');
  } else if (action === 'resolve') {
    check(current.externalDecision, 'No pending decision');
    current.reports.at(-1).resolution = field(input, 'resolution');
    current.externalDecision = null;
  } else {
    check(!current.externalDecision && !['approved', 'exhausted'].includes(current.status), 'Resolve decision or reopen first');
    if (action === 'close') {
      current.status = 'active';
    } else if (action === 'advance' || action === 'report') {
      check(current.status === 'active' && input.round === current.round, 'Expected active Frontier and current round');
      if (action === 'report') report(current, input);
      else {
        if (current.reports.at(-1)?.round !== current.round) current.stagnantRounds++;
        if (current.stagnantRounds >= limits[state.tier] ||
            (state.max_rounds && current.round >= state.max_rounds)) current.status = 'exhausted';
        else current.round++;
      }
    } else if (action === 'result') {
      const branch = state.branches.find(item => item.branch_id === input.branch_id);
      const retry = state.comparison && input.status === 'supported' && branch?.status === 'supported'
        && select(state)?.branch_ids?.includes(branch.branch_id);
      check(branch && (branch.status === 'pending' || (branch.status === 'supported' && input.status === 'refuted') || retry), 'Invalid branch transition');
      check(['supported', 'refuted'].includes(input.status), 'Invalid status');
      const measured = state.comparison && input.status === 'supported';
      check(Number.isFinite(measured ? input.score : input.score ?? 0), 'Invalid score');
      const evidence = field(input, 'evidence');
      if (measured) {
        const comparison = comparisonOf(input.comparison);
        check(Object.keys(comparison).every(key => comparison[key] === state.comparison[key]), 'Comparison mismatch');
        check(!state.branches.some(peer => peer.parent === branch.parent && peer.evidence.includes(evidence)),
          'Provide fresh evidence distinct from peers');
      }
      branch.status = input.status;
      branch.score = input.score ?? 0;
      branch.evidence.push(evidence);
    } else if (action === 'expand') {
      const next = nextStep(state);
      check(next.action === 'expand' && input.branch_id === next.branch_id, 'Compare peers before expanding the leading branch');
      wave(state, input, next.branch_id);
    } else throw new Error('Unknown explore action');
  }
  return state;
}

function changeState(path, change) {
  const lock = `${path}.lock`;
  if (change) writeFileSync(lock, String(process.pid), { flag: 'wx', mode: 0o600 });
  try {
    let state = null;
    if (lstatSync(path, { throwIfNoEntry: false })) {
      check(lstatSync(path).isFile(), 'Invalid explore state file');
      state = JSON.parse(readFileSync(path, 'utf8'));
    }
    if (!change) return state;
    const next = change(state);
    if (!next) return null;
    if (state && state.task_id !== next.task_id) {
      const archive = path.replace(/\.json$/, `-${randomUUID()}.json`);
      writeFileSync(archive, JSON.stringify(state), { flag: 'wx', mode: 0o600 });
    }
    const temp = `${path}.${randomUUID()}`;
    writeFileSync(temp, JSON.stringify(next), { flag: 'wx', mode: 0o600 });
    renameSync(temp, path);
    return next;
  } finally {
    if (change) unlinkSync(lock);
  }
}

export function sessionAction(memory, session, action, turn) {
  const path = join(memory, 'explore.json');
  if (!lstatSync(path, { throwIfNoEntry: false })) return;
  return changeState(path, state => {
    if (!state || state.session !== session) return;
    if (action !== 'idle') return update(state, { action, task_id: state.task_id });
    const current = state.frontier;
    if (state.interrupted || current.status !== 'active' || current.externalDecision ||
        (state.max_rounds && current.round >= state.max_rounds)) return;
    const token = typeof turn === 'string' && turn.trim()
      ? createHash('sha256').update(turn).digest('hex') : null;
    if (token && current.idleTurns?.includes(token)) return;
    if (current.notifiedRound === current.round) {
      if (!token || !current.idleTurns?.length) return;
      update(state, { action: 'advance', task_id: state.task_id, round: current.round });
    }
    if (token) (current.idleTurns ??= []).push(token);
    current.notifiedRound = current.round;
    return state;
  });
}

function revisionOf(state, taskId) {
  if (state?.task_id !== taskId) return undefined;
  if (state.frontier.status === 'approved') return state.frontier.reviewedRevision;
  return createHash('sha256').update(JSON.stringify(state)).digest('hex');
}

export function recordApproval(taskId, revision, dispatches) {
  changeState(file, state => {
    if (revisionOf(state, taskId) !== revision) {
      throw new Error('Exploration changed since review was requested');
    }
    if (state?.task_id !== taskId) return;
    check(revision, 'Missing exploration revision');
    check(!state.interrupted && !state.frontier.externalDecision, 'Resolve decision or resume before approval');
    const next = select(state);
    check(next?.action !== 'validate', 'Compare pending peers before approval');
    check(next?.action !== 'compare', 'Resolve the leading tie before approval');
    if (state.frontier.status === 'approved') {
      check(JSON.stringify(state.frontier.reviews) === JSON.stringify(dispatches), 'Already approved by different reviewers');
      return;
    }
    state.frontier.status = 'approved';
    state.frontier.reviewedRevision = revision;
    state.frontier.reviews = dispatches;
    return state;
  });
}

export function explorationRevision(taskId) {
  return revisionOf(changeState(file), taskId);
}

export function explore(event) {
  if (event !== undefined) {
    check(event && typeof event === 'object' && !Array.isArray(event), 'Invalid exploration');
  }
  const state = changeState(file, event === undefined ? null : current => update(current, event));
  return { state, next: nextStep(state) };
}
