import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { initialize } from '../scripts/aion-session.mjs';
import { explore as exploreEvent, explorationRevision, recordApproval } from '../scripts/explore.mjs';
import { reflect as reflectEvent } from '../scripts/reflect.mjs';

function project(context, api) {
  const cwd = mkdtempSync(join(tmpdir(), 'aion-research-'));
  const original = process.cwd();
  process.chdir(cwd);
  context.after(() => {
    process.chdir(original);
    rmSync(cwd, { recursive: true, force: true });
  });
  initialize(process.cwd());
  return (event, expectedError) => {
    if (event === undefined) return api();
    const input = { task_id: 'latency', ...event };
    if (expectedError) return assert.throws(() => api(input), expectedError);
    return api(input);
  };
}

function branches(...causes) {
  return causes.map(cause => ({ branch_id: cause, hypothesis: `${cause} adds latency`,
    prediction: `Bypassing ${cause} reduces p95` }));
}

const start = { action: 'start', observation: 'p95 doubled', branches: branches('cache', 'queue', 'disk') };
const report = { action: 'report', round: 1, strategy: 'bypass', evidence: 'trace-1' };
const comparison = { metric: 'p95', direction: 'minimize', sample: 'origins-1', evaluator: 'latency-v1' };

function measuredResult(branch_id, score, evidence = branch_id) {
  return { action: 'result', status: 'supported', branch_id, score, evidence, comparison };
}

test('comparison rejects incompatible measurements without changing the task', context => {
  const explore = project(context, exploreEvent);
  for (const invalid of [null, { metric: ' ' }, { direction: 'lower' }, { sample: [] }, { evaluator: 1 }]) {
    explore({ ...start, comparison: invalid && { ...comparison, ...invalid } }, /comparison|metric|direction|sample|evaluator/i);
    assert.equal(explore().state, null);
  }
  assert.deepEqual(explore({ ...start, comparison }).state.comparison, comparison);
  const before = explore(measuredResult('cache', 0));
  const result = measuredResult('queue', 2);
  for (const change of [{ metric: 'p90' }, { direction: 'maximize' }, { sample: 'origins-2' }, { evaluator: 'v2' }]) {
    explore({ ...result, comparison: { ...comparison, ...change } }, /comparison/i);
  }
  explore({ ...result, comparison: undefined }, /comparison/i);
  for (const score of [undefined, null, '2', Infinity, NaN]) explore({ ...result, score }, /score/i);
  explore({ ...result, evidence: ' cache ' }, /evidence/i);
  explore({ action: 'expand', branch_id: 'cache' }, /compare peers/i);
  assert.deepEqual(explore(), before);
});

test('minimize ranks nested peers and backtracks to the lowest remaining score', context => {
  const explore = project(context, exploreEvent);
  explore({ ...start, comparison });
  explore(measuredResult('disk', 9));
  explore(measuredResult('queue', 0));
  assert.equal(explore(measuredResult('cache', 3)).next.branch_id, 'queue');
  explore({ action: 'expand', branch_id: 'queue', observation: 'delay', branches: branches('lock', 'scheduler') });
  explore(measuredResult('lock', 4));
  assert.equal(explore(measuredResult('scheduler', 2)).next.branch_id, 'scheduler');
  const refute = branch_id => explore({ action: 'result', branch_id, status: 'refuted', evidence: `reject-${branch_id}` });
  assert.equal(refute('scheduler').next.branch_id, 'lock');
  assert.equal(refute('lock').next.branch_id, 'cache');
});

test('ties block expansion and approval until fresh measurements or refutation', context => {
  const explore = project(context, exploreEvent);
  explore({ ...start, comparison });
  explore(measuredResult('disk', 7));
  explore(measuredResult('cache', 3));
  const tied = explore(measuredResult('queue', 3));
  assert.equal(tied.next.action, 'compare');
  assert.deepEqual(tied.next.branch_ids, ['cache', 'queue']);
  const revision = explorationRevision('latency');
  const approve = token => recordApproval('latency', token, ['first', 'second']);
  assert.throws(() => approve(revision), /tie/i);
  explore({ action: 'expand', branch_id: 'cache' }, /compare peers/i);
  explore(measuredResult('disk', 1, 'other'), /transition/i);
  explore(measuredResult('queue', 1, 'queue'), /evidence/i);
  explore(measuredResult('queue', 1, 'cache'), /evidence/i);
  assert.deepEqual(explore(), tied);
  assert.equal(explore(measuredResult('queue', 2, 'retry')).next.branch_id, 'queue');
  assert.throws(() => approve(revision), /changed/);
  approve(explorationRevision('latency'));
  assert.equal(explore().next.action, 'complete');

  const maximize = { ...comparison, direction: 'maximize' };
  explore({ ...start, task_id: 'throughput', comparison: maximize });
  for (const branch of start.branches) {
    explore({ ...measuredResult(branch.branch_id, branch.branch_id === 'disk' ? 2 : 4),
      task_id: 'throughput', comparison: maximize });
  }
  assert.equal(explore().next.action, 'compare');
  const result = explore({ action: 'result', task_id: 'throughput', status: 'refuted', branch_id: 'cache', evidence: 'contradiction' });
  assert.equal(result.next.branch_id, 'queue');
});

function closed(context, options = {}) {
  const explore = project(context, exploreEvent);
  explore({ ...start, ...options });
  explore({ action: 'close' });
  return explore;
}

test('compare peers before expanding, then backtrack after contradictory evidence', context => {
  const explore = project(context, exploreEvent);
  explore({ ...start, branches: start.branches.slice(0, 2) }, /at least 3/i);
  explore({ ...start, branches: branches('cache', 'queue', 'CACHE') }, /duplicate hypothesis/i);
  const expand = { action: 'expand', branch_id: 'queue', observation: 'queue delay',
    branches: branches('lock', 'scheduler') };
  const result = (branch_id, score, evidence) => explore({ action: 'result', branch_id, score,
    status: score ? 'supported' : 'refuted', evidence });
  explore(start);
  const pending = result('queue', 9, 'trace-1').next;
  assert.equal(pending.mode, 'BFS');
  assert.deepEqual(pending.branches.map(branch => branch.branch_id), ['cache', 'disk']);
  explore(expand, /compare peers/i);
  result('cache', 4, 'trace-2');
  const leading = result('disk', 0, 'trace-3').next;
  assert.deepEqual(leading, { action: 'expand', mode: 'DFS', branch_id: 'queue', wave: 1 });
  explore({ ...expand, branch_id: 'cache' }, /leading/i);
  explore({ ...expand, branches: branches('lock') }, /at least 2/i);
  const children = explore(expand).next.branches;
  assert.deepEqual(children.map(branch => [branch.parent, branch.wave]), [['queue', 2], ['queue', 2]]);
  const { state, next } = result('queue', 0, 'counterexample');
  assert.deepEqual(next, { ...leading, branch_id: 'cache' });
  const queue = state.branches.find(branch => branch.branch_id === 'queue');
  assert.equal(queue.observation, start.observation);
  assert.equal(queue.prediction, start.branches[1].prediction);
  assert.deepEqual(queue.evidence, ['trace-1', 'counterexample']);
});

test('early closure preserves pending work and rejects duplicate round reports', context => {
  const explore = closed(context);
  assert.equal(explore().state.task_id, 'latency');
  assert.deepEqual(explore().next.branches.map(branch => branch.branch_id), ['cache', 'queue', 'disk']);
  const accepted = explore(report);
  explore({ ...report, evidence: 'trace-2' }, /one report/i);
  assert.deepEqual(explore(), accepted);
  explore({ action: 'advance', round: 1 });
  const repeated = explore({ ...report, round: 2, strategy: 'renamed' }).state.frontier;
  assert.equal(repeated.reports.at(-1).progress, false);
  assert.equal(repeated.stagnantRounds, 1);
});

test('approval cannot skip pending peers or carry over to a reopened goal', context => {
  const explore = project(context, exploreEvent);
  explore(start);
  const review = () => explorationRevision('latency');
  const approve = revision => recordApproval('latency', revision, ['ctx_first', 'ctx_second']);
  const original = review();
  assert.throws(() => approve(original), /pending peers/);
  for (const { branch_id } of start.branches) {
    explore({ action: 'result', branch_id, status: 'refuted', evidence: `trace-${branch_id}` });
  }
  assert.throws(() => approve(original), /changed/);
  const latest = review();
  approve(latest);
  approve(latest);
  assert.equal(explore().next.action, 'complete');
  explore({ action: 'reopen' });
  assert.throws(() => approve(latest), /changed/);
  assert.equal(explore().next.action, 'review');
});

test('reused evidence cannot establish a better metric', context => {
  const explore = closed(context);
  const measured = { ...report, direction: 'minimize', value: 50 };
  explore(measured);
  explore({ action: 'advance', round: 1 });
  const frontier = explore({ ...measured, round: 2, value: 20 }).state.frontier;
  assert.equal(frontier.reports.at(-1).progress, false);
  assert.equal(frontier.bestValue, 50);
  assert.equal(frontier.stagnantRounds, 1);
  explore({ action: 'advance', round: 2 });
  const improved = explore({ ...measured, round: 3, evidence: 'trace-2', value: 20 }).state.frontier;
  assert.equal(improved.bestValue, 20);
  assert.equal(improved.bestEvidence, 'trace-2');
  assert.equal(improved.baselineValue, 50);
});

test('adding a metric to reused evidence cannot set a baseline or direction', context => {
  const explore = closed(context);
  explore(report);
  explore({ action: 'advance', round: 1 });
  const repeated = explore({ ...report, round: 2, direction: 'maximize', value: 10 }).state.frontier;
  assert.equal(repeated.direction, null);
  assert.equal(repeated.baselineValue, null);
  assert.equal(repeated.bestValue, null);
  explore({ action: 'advance', round: 2 });
  const fresh = explore({ ...report, round: 3, evidence: 'trace-2', direction: 'minimize', value: 7 }).state.frontier;
  assert.equal(fresh.direction, 'minimize');
  assert.equal(fresh.baselineValue, 7);
});

for (const [tier, limit] of Object.entries({ LIGHT: 2, MEDIUM: 3, FULL: 5 })) {
  test(`${tier} exhausts after ${limit} silent rounds`, context => {
    const explore = closed(context, { tier });
    for (let round = 1; round <= limit; round++) {
      const { state } = explore({ action: 'advance', round });
      assert.equal(state.frontier.stagnantRounds, round);
      assert.equal(state.frontier.status, round === limit ? 'exhausted' : 'active');
    }
    assert.equal(explore().next.action, 'reopen');
  });
}

test('pending decision survives stagnation until resolved, reopening resets Frontier', context => {
  const explore = closed(context, { tier: 'LIGHT' });
  explore(report);
  explore({ action: 'advance', round: 1 });
  explore({ action: 'advance', round: 2 });
  const pending = explore({ ...report, round: 3, externalDecision: 'raise budget?' });
  assert.equal(pending.state.frontier.stagnantRounds, 2);
  assert.equal(pending.next.action, 'resolve');
  explore({ action: 'advance', round: 3 }, /decision/i);
  explore({ action: 'reopen' }, /decision/i);
  assert.deepEqual(explore(), pending);
  const resolved = explore({ action: 'resolve', resolution: 'declined' });
  assert.equal(resolved.state.frontier.reports.at(-1).resolution, 'declined');
  assert.equal(explore({ action: 'advance', round: 3 }).next.action, 'reopen');
  const reset = explore({ action: 'reopen' }).state.frontier;
  assert.equal(reset.status, 'inactive');
  assert.equal(reset.round, 1);
  assert.equal(reset.stagnantRounds, 0);
  assert.equal(reset.bestEvidence, null);
  assert.deepEqual(reset.reports, []);
});

test('explicit resume restores pending work but cannot override the round limit', context => {
  const explore = closed(context, { tier: 'FULL', max_rounds: 1 });
  const before = explore();
  explore({ action: 'interrupt' });
  explore({ action: 'advance', round: 1 }, /interrupt/i);
  assert.equal(explore().next.action, 'resume');
  assert.deepEqual(explore({ action: 'resume' }), before);
  explore(report);
  const exhausted = explore({ action: 'advance', round: 1 });
  assert.equal(exhausted.state.frontier.status, 'exhausted');
  assert.equal(exhausted.state.frontier.stagnantRounds, 0);
  explore({ action: 'interrupt' });
  explore({ action: 'advance', round: 1 }, /interrupt/i);
  assert.deepEqual(explore({ action: 'resume' }), exhausted);
  explore({ action: 'close' }, /reopen/i);
  assert.equal(explore().next.action, 'reopen');
});

const failure = { trigger: 'load', action: 'query', outcome: 'failure', root_cause: 'timeout',
  scope: 'cache', evidence: 'trace', severity: 'blocker' };

test('invalid events leave exploration and reflection files unchanged', context => {
  const explore = project(context, exploreEvent);
  assert.deepEqual(explore(), { state: null, next: { action: 'start' } });
  const initial = explore(start);
  const files = ['explore.json', 'positive.md', 'negative.md', 'evolution-log.md'];
  const snapshot = () => files.map(name => readFileSync(join('.aion/memory', name), 'utf8'));
  const before = snapshot();
  for (const event of [null, false, '-', []]) {
    assert.throws(() => exploreEvent(event), /Invalid exploration/);
    assert.throws(() => reflectEvent(event), /Invalid reflection/);
  }
  explore({ action: 'result', branch_id: 'cache', status: 'supported' }, /Missing evidence/);
  for (const trials of [null, {}, [null]]) {
    assert.throws(() => reflectEvent({ task_id: 'latency', entries: [failure], trials }), /Invalid reflection/);
  }
  assert.deepEqual(explore(), initial);
  assert.deepEqual(snapshot(), before);
});

test('severity thresholds count distinct tasks within each cause and scope', context => {
  const reflect = project(context, reflectEvent);
  const thresholds = { blocker: 1, high: 2, medium: 3, low: 5 };
  const entries = Object.keys(thresholds).map(severity => ({ ...failure, severity, scope: severity }));
  reflect({ entries: [{ ...failure, severity: 'high', scope: 'high', root_cause: 'eviction' },
    { ...failure, severity: 'high', scope: 'other' }] });
  for (let count = 1; count <= 5; count++) {
    const { gaps } = reflect({ task_id: `run-${count}`, entries: [...entries, { ...entries[1], evidence: 'extra' }] });
    assert.deepEqual(gaps.map(gap => [gap.scope, gap.severity, gap.occurrences]).sort(),
      Object.keys(thresholds).filter(level => thresholds[level] <= count).map(level => [level, level, count]).sort());
  }
});

for (const [candidate, status] of [[8, 'recommended'], [10, 'deprecated']]) {
  test(`two independent matching shadow trials yield ${status}`, context => {
    const reflect = project(context, reflectEvent);
    reflect({ entries: [failure] });
    const trial = { root_cause: failure.root_cause, scope: failure.scope, proposal: 'batch', applicable: true,
      metric: 'p95', direction: 'min', baseline: 10, candidate: 9, baseline_evidence: 'base-1', candidate_evidence: 'new-1' };
    const second = { ...trial, baseline_evidence: 'base-2', candidate_evidence: 'new-2', candidate };
    const run = (task_id, ...trials) => reflect({ task_id, trials }).gaps[0];
    const first = run('shadow-1', trial);
    assert.equal(first.status, 'proposed');
    assert.equal(first.trials.length, 1);
    assert.deepEqual(run('shadow-1', second), first);
    assert.deepEqual(run('shadow-2', { ...second, candidate_evidence: 'new-1' },
      { ...second, baseline_evidence: 'base-1' }, { ...second, proposal: 'retry' }), first);
    const final = run('shadow-2', second);
    assert.equal(final.status, status);
    assert.deepEqual(final.trials.map(item => item.task_id), ['shadow-1', 'shadow-2']);
    assert.deepEqual(reflect().gaps[0], final);
  });
}
