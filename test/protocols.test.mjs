import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { dispatch } from '../scripts/orca.mjs';
import { guide, listGuides } from '../scripts/guide.mjs';
import { review, validateReport } from '../scripts/review.mjs';

const checks = ['brainstorm', 'deep_reasoning', 'critic_loop', 'ts_critic', 'c_critic',
  'search_coverage', 'todo_semantics', 'report_evidence', 'figure_analysis', 'visual_test_loop'];

function project(context) {
  const root = mkdtempSync('/tmp/aion-protocol-');
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, 'project');
  mkdirSync(cwd);
  return cwd;
}

function critic(role) {
  return {
    task_id: 'audit', role, status: 'done', amendments: ['Use local evidence'],
    completed_work: ['Checked the evidence'], remaining_gaps: [], new_risks: [],
    memory_updates: { positive: [], negative: [], relation: [], trace_events: [] },
    rule_or_protocol_updates: [], suggested_next_step: 'Deliver findings', suggested_next_agent: 'main',
    follow_up_actions: [], can_self_continue: false, self_critique: ['Rechecked all ten gates'],
    why_not_stop: 'All checks passed', evidence: ['result.txt'], blockers: [],
    stop_go: {
      protocol_version: '0.2.0', signal: 'allow-stop', scope: 'full_task', reason: 'Evidence verified',
      next_required_action: 'Deliver findings', complete_state: true, remaining_action_count: 0,
      closure_checks: Object.fromEntries(checks.map(name => [name, 'pass'])),
    },
  };
}

function pair(context) {
  const original = process.cwd();
  context.after(() => process.chdir(original));
  process.chdir(project(context));
  writeFileSync('result.txt', 'verified');
  const ts = critic('ts-critic');
  const cold = critic('c-critic');
  const validate = (report, role) => validateReport(report, {
    task_id: 'audit', role, amendments: ['Use local evidence'],
  });
  return { ts, cold, decide: () => review(validate(ts, 'ts-critic'), validate(cold, 'c-critic')) };
}

function oppose(report, signal = 'continue') {
  report.blockers = ['Recheck evidence'];
  Object.assign(report.stop_go, { signal, reason: 'Evidence disputed', next_required_action: 'Recheck evidence',
    remaining_action_count: 1, complete_state: false });
  report.stop_go.closure_checks.report_evidence = 'fail';
}

test('two complete independent reports permit closure', context => {
  const { cold, decide } = pair(context);
  assert.deepEqual(decide(), { decision: 'allow-stop', role: cold.role, gate: cold.stop_go });
});

for (const name of checks) {
  for (const state of ['missing', 'fail']) {
    test(`reject ${state} ${name} on either allow-stop`, context => {
      const { ts, cold, decide } = pair(context);
      for (const report of [ts, cold]) {
        const fields = report.stop_go.closure_checks;
        if (state === 'missing') delete fields[name];
        else fields[name] = state;
        assert.throws(decide, Error, report.role);
        fields[name] = 'pass';
      }
    });
  }
}

for (const [label, change] of [
  ['remaining action', report => { report.stop_go.remaining_action_count = 1; }],
  ['follow-up', report => { report.follow_up_actions = ['Recheck']; report.can_self_continue = true; }],
  ['can continue independently', report => { report.can_self_continue = true; }],
  ['gap', report => { report.remaining_gaps = ['Unverified']; }],
  ['blocker', report => { report.blockers = ['Unresolved']; }],
  ['missing blockers', report => { delete report.blockers; }],
  ['malformed blockers', report => { report.blockers = {}; }],
  ['empty blocker text', report => { report.blockers = [' ']; }],
  ['invalid role', report => { report.role = 'coder'; }],
  ['missing amendment', report => { delete report.amendments; }],
  ['partial status', report => { report.status = 'partial'; }],
  ['incomplete state', report => { report.stop_go.complete_state = false; }],
  ['narrow scope', report => { report.stop_go.scope = 'current_loop'; }],
  ['unknown signal', report => { report.stop_go.signal = 'stop'; }],
]) {
  test(`no closure with ${label}`, context => {
    const { ts, decide } = pair(context);
    change(ts);
    assert.throws(decide);
  });
}

test('review requires distinct critic roles and matching tasks', context => {
  const { ts, cold } = pair(context);
  assert.throws(() => review(ts, ts));
  assert.throws(() => review(ts, { ...cold, task_id: 'other' }));
  assert.throws(() => review(ts, { ...cold, amendments: ['Different contract'] }));
});

test('cold rebuttal takes priority over TS continue without losing its gate', context => {
  const { ts, cold, decide } = pair(context);
  oppose(ts);
  oppose(cold, 'rebuttal-required');
  assert.deepEqual(decide(), { decision: 'rebuttal-required', role: cold.role, gate: cold.stop_go,
    handoff: { restart_role: 'requirements-analyst', blockers: ['Recheck evidence'], sources: [
      { role: cold.role, next_required_action: 'Recheck evidence', blockers: ['Recheck evidence'] },
      { role: ts.role, next_required_action: 'Recheck evidence', blockers: ['Recheck evidence'] },
    ] } });
});

test('cold approval cannot close over TS continue', context => {
  const { ts, decide } = pair(context);
  oppose(ts);
  assert.deepEqual(decide(), { decision: 'continue', role: ts.role, gate: ts.stop_go,
    handoff: { blockers: ['Recheck evidence'], sources: [
      { role: ts.role, next_required_action: 'Recheck evidence', blockers: ['Recheck evidence'] },
    ] } });
});

test('cold continue preserves both objections and the TS rebuttal action verbatim', context => {
  const { ts, cold, decide } = pair(context);
  oppose(ts, 'rebuttal-required');
  oppose(cold);
  cold.blockers = [];
  cold.remaining_gaps = [' Missing baseline '];
  ts.stop_go.next_required_action = 'Answer the evidence challenge';
  const result = decide();
  assert.equal(result.decision, 'continue');
  assert.equal(result.gate, cold.stop_go);
  assert.deepEqual(result.handoff, {
    restart_role: 'requirements-analyst', blockers: [' Missing baseline ', 'Recheck evidence'],
    sources: [
      { role: cold.role, next_required_action: 'Recheck evidence', blockers: [' Missing baseline '] },
      { role: ts.role, next_required_action: 'Answer the evidence challenge', blockers: ['Recheck evidence'] },
    ],
  });
  ts.blockers = [false];
  assert.throws(() => review(ts, cold), /stop-go/);
});

test('continue without an explicit objection keeps the ordinary decision', context => {
  const { cold, decide } = pair(context);
  oppose(cold);
  cold.blockers = [];
  assert.deepEqual(decide(), { decision: 'continue', role: cold.role, gate: cold.stop_go });
});

test('handoff keeps only open rebuttals, recheck gaps and outstanding changes', context => {
  const { ts, cold } = pair(context);
  oppose(cold);
  oppose(ts);
  cold.blockers = ts.blockers = [];
  const response = { issue: 'proof', accepted: true, current_evidence: ['result.txt'], fix_plan: [],
    missing_evidence: [], status: 'resolved', remaining_blocker: '', request_recheck: 'Confirm proof' };
  cold.rebuttal = [response, { ...response, issue: 'scope', status: 'partial',
    remaining_blocker: 'missing dates', missing_evidence: ['timeline'] }];
  const row = { issue: 'closed', verdict: 'accept', reason: 'verified', remaining_gap: [],
    required_next_change: 'none', stop_signal: 'continue', todo_action: 'keep',
    remaining_action_count: 1, unblocked: true };
  ts['ts_ts-critic_recheck'] = [row, { ...row, issue: 'trial', verdict: 'reject', unblocked: false,
    todo_action: 'back_to_todo', remaining_gap: ['missing dates'], required_next_change: ['Repeat trial'] },
    { ...row, issue: 'sample', required_next_change: 'Check split' }];
  const { handoff } = review(ts, cold);
  assert.equal(handoff.restart_role, 'requirements-analyst');
  assert.deepEqual(handoff.blockers, ['scope', 'missing dates', 'timeline', 'trial', 'Repeat trial',
    'sample', 'Check split']);
  assert.deepEqual(handoff.sources[1].blockers, ['trial', 'missing dates', 'Repeat trial', 'sample', 'Check split']);
  const task = { task_id: ts.task_id, role: 'worker', amendments: ts.amendments,
    mode: 'rebuttal', blockers: handoff.blockers };
  const reply = { ...critic('worker'), rebuttal: task.blockers.map(issue => ({ ...response, issue })) };
  assert.equal(validateReport(reply, task), reply);
});

for (const [label, change] of [
  ['invalid TS signal', ts => { ts.stop_go.signal = 'unknown'; }],
  ['missing scope', (_, cold) => { delete cold.stop_go.scope; }],
  ['missing checks', (_, cold) => { delete cold.stop_go.closure_checks; }],
  ['negative action count', (_, cold) => { cold.stop_go.remaining_action_count = -1; }],
  ['nonboolean state', (_, cold) => { cold.stop_go.complete_state = 'false'; }],
  ['invalid blockers', (_, cold) => { cold.blockers = [false]; }],
]) {
  test(`no unvalidated continue with ${label}`, context => {
    const { ts, cold, decide } = pair(context);
    oppose(cold);
    change(ts, cold);
    assert.throws(decide);
  });
}

test('evidence must still exist and resolve to a project file', context => {
  const { ts, cold, decide } = pair(context);
  writeFileSync('../outside', 'external');
  symlinkSync('../outside', 'link');
  for (const path of [process.cwd() + '/result.txt', '../outside', 'link', '.', 'missing']) {
    ts.evidence = [path];
    assert.throws(decide, Error, path);
    assert.throws(() => review(ts, cold), Error, path);
  }
  ts.evidence = ['result.txt'];
  assert.equal(decide().decision, 'allow-stop');
  rmSync('result.txt');
  assert.throws(decide);
});

test('direct review rechecks both reports if evidence disappears after validation', context => {
  const { ts, cold } = pair(context);
  writeFileSync('proof.txt', 'confirmed');
  cold.evidence = ['proof.txt'];
  cold.rebuttal = [{ issue: 'claim', accepted: false, current_evidence: ['proof.txt'], fix_plan: [],
    missing_evidence: [], status: 'resolved', remaining_blocker: '', request_recheck: 'Read proof.txt' }];
  const task = { task_id: ts.task_id, amendments: ts.amendments };
  validateReport(ts, { ...task, role: ts.role });
  validateReport(cold, { ...task, role: cold.role, mode: 'rebuttal', blockers: ['claim'] });
  assert.equal(review(ts, cold).decision, 'allow-stop');
  for (const path of ['proof.txt', 'result.txt']) {
    rmSync(path);
    assert.throws(() => review(ts, cold), /ENOENT|evidence/i);
    writeFileSync(path, 'confirmed');
  }
  for (const report of [ts, cold]) {
    const evidence = report.evidence;
    report.evidence = [];
    assert.throws(() => review(ts, cold), /evidence/i);
    report.evidence = evidence;
    const work = report.completed_work;
    report.completed_work = [];
    assert.throws(() => review(ts, cold), /work/i);
    report.completed_work = work;
  }
});

test('a reviewer can report a blocker before evidence is available', context => {
  const { ts, cold, decide } = pair(context);
  oppose(cold);
  Object.assign(cold, { status: 'blocked', completed_work: [], evidence: [] });
  assert.equal(review(ts, cold).decision, 'continue');
  assert.equal(decide().decision, 'continue');
});

test('a rebuttal and its recheck must account for every original objection', context => {
  const { ts } = pair(context);
  const task = { task_id: ts.task_id, role: 'worker', mode: 'rebuttal', blockers: ['missing trial', 'scope'],
    amendments: ts.amendments };
  const response = { ...ts, role: 'worker', rebuttal: task.blockers.map(issue => ({
    issue, accepted: true, current_evidence: ['result.txt'], fix_plan: [], missing_evidence: [],
    status: 'resolved', remaining_blocker: '', request_recheck: 'Read result.txt',
  })) };
  assert.equal(validateReport(response, task), response);
  response.rebuttal[1].issue = task.blockers[0];
  assert.throws(() => validateReport(response, task), /skipped/);
  task.role = ts.role;
  const rows = task.blockers.map(issue => ({ issue, verdict: 'accept', reason: 'verified',
    remaining_gap: [], required_next_change: 'none', stop_signal: 'allow-stop',
    todo_action: 'keep', remaining_action_count: 0, unblocked: true }));
  ts['ts_ts-critic_recheck'] = rows;
  assert.equal(validateReport(ts, task), ts);
  rows[0].verdict = 'reject';
  assert.throws(() => validateReport(ts, task), /recheck/);
});

test('a cold approval requires resolved rebuttals without missing evidence or residual blockers', context => {
  const { ts, cold } = pair(context);
  const task = { task_id: cold.task_id, role: cold.role, mode: 'rebuttal', blockers: ['proof'],
    amendments: cold.amendments };
  const resolved = { issue: 'proof', accepted: true, current_evidence: ['result.txt'], fix_plan: [],
    missing_evidence: [], status: 'resolved', remaining_blocker: '', request_recheck: 'Confirm proof' };
  cold.rebuttal = [resolved];
  assert.equal(review(ts, validateReport(cold, task)).decision, 'allow-stop');
  cold.rebuttal = [{ ...resolved, accepted: false, remaining_blocker: ' ' }];
  assert.equal(review(ts, validateReport(cold, task)).decision, 'allow-stop');
  for (const change of [
    { status: 'unresolved', remaining_blocker: 'missing proof', current_evidence: [], missing_evidence: ['proof'] },
    { status: 'partial', remaining_blocker: 'missing proof' },
    { remaining_blocker: 'missing proof' },
    { missing_evidence: ['proof'] },
    { current_evidence: [] },
  ]) {
    cold.rebuttal = [{ ...resolved, ...change }];
    assert.throws(() => validateReport(cold, task), /rebuttal|blocker/i);
    assert.throws(() => review(ts, cold), /rebuttal|blocker/i);
  }
  cold.rebuttal = [resolved];
  assert.throws(() => validateReport(cold, { ...task, mode: 'normal' }), /rebuttal/i);
  assert.throws(() => validateReport(cold, { ...task, mode: undefined }), /rebuttal/i);
  cold.rebuttal = [{ ...resolved, status: 'partial', remaining_blocker: 'more data' }];
  oppose(cold);
  assert.equal(review(ts, validateReport(cold, task)).decision, 'continue');
});

test('a recheck cannot authorize closure while requesting follow-up work', context => {
  const { ts, cold } = pair(context);
  const task = { task_id: ts.task_id, role: ts.role, mode: 'rebuttal', blockers: ['proof'],
    amendments: ts.amendments };
  const accepted = { issue: 'proof', verdict: 'accept', reason: 'verified', remaining_gap: [],
    required_next_change: 'none', stop_signal: 'allow-stop', todo_action: 'keep',
    remaining_action_count: 0, unblocked: true };
  ts['ts_ts-critic_recheck'] = [accepted];
  assert.equal(review(validateReport(ts, task), cold).decision, 'allow-stop');
  assert.throws(() => validateReport(ts, { ...task, mode: undefined }), /recheck/i);
  for (const change of [{ verdict: 'partial_accept' }, { todo_action: 'add_followup' },
    { stop_signal: 'continue' }, { remaining_action_count: 1 },
    { required_next_change: 'Repeat the trial' }, { required_next_change: ['Repeat the trial'] },
    { required_next_change: [false] }, { required_next_change: undefined },
    { unblocked: false }, { remaining_gap: ['unverified'] }]) {
    ts['ts_ts-critic_recheck'] = [{ ...accepted, ...change }];
    assert.throws(() => validateReport(ts, task), /recheck/i);
    assert.throws(() => review(ts, cold), /recheck/i);
  }
});

test('the original protocol uses a list of required changes in TS rechecks', context => {
  const { ts, cold } = pair(context);
  const task = { task_id: ts.task_id, role: ts.role, mode: 'rebuttal', blockers: ['proof'],
    amendments: ts.amendments };
  const row = { issue: 'proof', verdict: 'accept', reason: 'verified', remaining_gap: [],
    required_next_change: [], stop_signal: 'allow-stop', todo_action: 'keep',
    remaining_action_count: 0, unblocked: true };
  ts['ts_ts-critic_recheck'] = [row];
  assert.equal(review(validateReport(ts, task), cold).decision, 'allow-stop');
  oppose(ts);
  Object.assign(row, { verdict: 'reject', unblocked: false, todo_action: 'add_followup',
    remaining_gap: ['proof'], required_next_change: ['Repeat the trial'],
    stop_signal: 'continue', remaining_action_count: 1 });
  assert.equal(review(validateReport(ts, task), cold).decision, 'continue');
  row.required_next_change = [''];
  assert.throws(() => validateReport(ts, task), /recheck/i);
});

test('wrong-role, mixed or empty rebuttal arrays cannot hide objections', context => {
  const { ts, cold } = pair(context);
  for (const report of [ts, cold]) {
    const task = { task_id: report.task_id, role: report.role, mode: 'rebuttal', blockers: ['proof'],
      amendments: report.amendments };
    const own = report === ts ? 'ts_ts-critic_recheck' : 'rebuttal';
    const other = report === ts ? 'rebuttal' : 'ts_ts-critic_recheck';
    report[other] = [{ issue: 'proof', status: 'unresolved' }];
    assert.throws(() => review(ts, cold), /rebuttal|recheck/i);
    report[own] = [];
    assert.throws(() => validateReport(report, task), /rebuttal|recheck/i);
    assert.throws(() => review(ts, cold), /rebuttal|recheck/i);
    delete report[other];
    assert.throws(() => review(ts, cold), /rebuttal|recheck/i);
    delete report[own];
  }
});

test('a critic cannot silently drop original blockers by omitting rebuttal mode', context => {
  const { ts, cold } = pair(context);
  for (const report of [ts, cold]) {
    const task = { task_id: report.task_id, role: report.role, amendments: report.amendments,
      blockers: ['proof'] };
    assert.throws(() => validateReport(report, task), /blocker|rebuttal/i);
    oppose(report);
    assert.equal(validateReport(report, task).stop_go.signal, 'continue');
  }
});

for (const [label, fields, expected] of [
  ['blocked audit', { validity: 'blocked' }, /blocked/i],
  ['missing amendments', { validity: 'valid-with-amendments' }, /amendment/i],
  ['missing rebuttal blockers', { mode: 'rebuttal' }, /blocker/i],
  ['malformed rebuttal blockers', { mode: 'rebuttal', blockers: [null] }, /blocker/i],
  ['invalid role', { role: 'agent' }, /role/i],
  ['unsupported role', { role: 'unknown' }, /role/i],
  ['missing full history', { context_mode: 'full_context' }, /context/i],
  ['missing snapshot reference', { context_mode: 'compacted_context' }, /context/i],
  ['cold critic with full history', { role: 'c-critic', context_mode: 'full_context' }, /minimal_context/i],
  ['unknown protocol', { protocols: ['missing'] }, /protocol/i],
  ['unknown research check', { checks: ['../event'] }, /check/i],
  ['malformed context', { context_mode: ['full_context'] }, /context/i],
  ['unknown context', { context_mode: 'unknown' }, /context/i],
  ['no native fallback when Orca is absent', {}, /Orca models failed.*ENOENT/i],
]) {
  test(`dispatch: ${label}`, context => {
    const cwd = project(context);
    const packet = { task_id: 'audit', role: 'worker', objective: 'Verify evidence',
      focus: ['Check files'], constraints: ['Read only'], output: 'reportback', validity: 'valid', ...fields };
    const original = process.cwd();
    const command = process.env.ORCA_CLI_COMMAND;
    const stdout = context.mock.method(process.stdout, 'write', () => true);
    try {
      process.chdir(cwd);
      process.env.ORCA_CLI_COMMAND = join(cwd, 'absent-orca');
      assert.throws(() => dispatch(packet, { agent: 'pi', model: 'test', effort: 'low' }), expected);
      assert.equal(stdout.mock.callCount(), 0);
    } finally {
      stdout.mock.restore();
      process.chdir(original);
      if (command === undefined) delete process.env.ORCA_CLI_COMMAND;
      else process.env.ORCA_CLI_COMMAND = command;
    }
  });
}

test('host guides reference the data API', () => {
  for (const [section, names] of Object.entries(listGuides())) {
    for (const name of names) {
      assert.doesNotMatch(guide(section, name), /\baion (guide|dispatch|status|report|review|explore|reflect)\b/i,
        `${section}/${name}`);
    }
  }
  assert.match(guide('skills', 'planning'), /explore\(event\)/);
  assert.match(guide('skills', 'self-purify'), /reflect\(event\)/);
  assert.match(guide('protocols', 'dispatch'), /dispatch\(packet, \{agent, model, effort\}\)/);
});
