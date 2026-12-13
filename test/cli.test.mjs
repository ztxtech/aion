import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { initialize } from '../scripts/aion-session.mjs';
import { explore as exploreEvent, guide, listGuides } from '../scripts/index.mjs';

const cli = fileURLToPath(new URL('../bin/aion.mjs', import.meta.url));
const handler = fileURLToPath(new URL('../scripts/hook.mjs', import.meta.url));

function project(context) {
  const cwd = realpathSync(mkdtempSync('/tmp/aion-cli-'));
  context.after(() => rmSync(cwd, { recursive: true, force: true }));
  const env = {
    HOME: cwd, CFFIXED_USER_HOME: cwd, XDG_CONFIG_HOME: join(cwd, '.config'),
    CODEX_HOME: join(cwd, '.codex'), CLAUDE_CONFIG_DIR: join(cwd, '.claude'),
    MAGPIE_BIN: join(cwd, 'no-magpie'),
  };
  function run(args, input, error, entry = cli) {
    const result = spawnSync(process.execPath, [entry, ...args], { cwd, env, encoding: 'utf8', timeout: 10000,
      input: typeof input === 'string' ? input : JSON.stringify(input) });
    if (result.error) throw result.error;
    if (error) {
      assert.equal(result.status, 1);
      assert.match(result.stderr, error);
      assert.equal(result.stdout, '');
      return;
    }
    assert.equal(result.status, 0, result.stderr);
    return result.stdout === '' ? undefined : JSON.parse(result.stdout);
  }
  function hook(event, fields = {}, error) {
    const input = typeof fields === 'string' ? fields : { hook_event_name: event, session_id: 'alpha', cwd, ...fields };
    return run([event, cwd], input, error, handler);
  }
  return { cwd, run, hook };
}

test('memory initialization repairs only missing files and preserves existing findings on replay', context => {
  const { cwd } = project(context);
  const { memory, created } = initialize(cwd);
  assert.equal(memory, join(cwd, '.aion', 'memory'));
  assert.ok(created.includes('.aion/trace.md'));
  const findings = join(memory, 'positive.md');
  const missing = join(memory, 'progress.md');
  const template = readFileSync(missing, 'utf8');
  writeFileSync(findings, 'retained evidence');
  rmSync(missing);
  assert.deepEqual(initialize(cwd).created, ['.aion/memory/progress.md']);
  assert.equal(readFileSync(missing, 'utf8'), template);
  assert.deepEqual(initialize(cwd).created, []);
  assert.equal(readFileSync(findings, 'utf8'), 'retained evidence');
});

test('config reads are passive, mode changes preserve other keys and invalid writes fail', context => {
  const { cwd, run } = project(context);
  const path = join(cwd, '.aion/config.json');
  assert.deepEqual(run(['config']), { mode: 'autonomous' });
  assert.deepEqual(run(['config', 'mode']), { mode: 'autonomous' });
  run(['config', 'mode', 'auto'], undefined, /Expected autonomous or interactive/);
  run(['config', 'mode', 'interactive', 'extra'], undefined, /Expected init or config/);
  assert.equal(existsSync(join(cwd, '.aion')), false);
  assert.deepEqual(run(['config', 'mode', 'interactive']), { mode: 'interactive' });
  writeFileSync(path, JSON.stringify({ mode: 'interactive', custom: { flag: true } }));
  run(['config', 'mode', 'invalid'], undefined, /Expected autonomous or interactive/);
  assert.deepEqual(run(['config']), { mode: 'interactive' });
  assert.deepEqual(run(['config', 'mode', 'autonomous']), { mode: 'autonomous' });
  assert.deepEqual(JSON.parse(readFileSync(path)), { mode: 'autonomous', custom: { flag: true } });
  writeFileSync(path, '[]');
  run(['config', 'mode', 'interactive'], undefined, /Invalid .aion/);
  assert.equal(readFileSync(path, 'utf8'), '[]');
});

test('project defaults apply on the next event except for explicit session overrides', context => {
  const { run, hook } = project(context);
  const prompt = (session_id, text) => hook('UserPromptSubmit', { session_id, prompt: text }).hookSpecificOutput.additionalContext;
  const start = hook('SessionStart').hookSpecificOutput.additionalContext;
  assert.match(start, /autonomous.*\.aion\/runtime\/docs\/HOST\.md/);
  assert.doesNotMatch(start, /aion (?:guide|dispatch|explore|reflect|review)\b/);
  assert.match(prompt('beta', '/aion auto'), /autonomous/);
  run(['config', 'mode', 'interactive']);
  assert.match(prompt('alpha', 'next'), /interactive/);
  assert.match(prompt('beta', 'next'), /autonomous/);
  assert.match(prompt('beta', '/aion default'), /interactive/);
  assert.match(prompt('alpha', '我回来了'), /interactive/);
  run(['config', 'mode', 'autonomous']);
  assert.match(prompt('alpha', 'next'), /interactive/);
  assert.match(prompt('beta', 'next'), /autonomous/);
  assert.match(prompt('alpha', '/aion default'), /autonomous/);
  assert.equal(hook('Stop', { turn_id: 'unbound' }), undefined);
});

test('retired CLI commands fail before touching a project', context => {
  const { cwd, run } = project(context);
  for (const command of ['install', 'guide', 'hook', 'sync', 'dispatch', 'review', 'status', 'report', 'explore', 'reflect']) {
    run([command], undefined, /Expected init or config/);
  }
  run(['init', '--agents', 'other'], undefined, /Expected --agents/);
  run(['init'], undefined, /Cannot run Magpie/);
  assert.equal(existsSync(join(cwd, '.aion')), false);
});

test('host guides resolve references and respect the project and session modes', () => {
  const catalog = listGuides();
  for (const [section, names] of Object.entries(catalog)) {
    for (const name of names) {
      const body = guide(section, name);
      assert.doesNotMatch(body, /\baion (?:install|sync|guide|hook|dispatch|status|report|review|explore|reflect)\b|\.opencode\/|\.aion\/runtime\/index\.mjs/);
      for (const [, group, target] of body.matchAll(/guide\("(\w+)", "([\w-]+)"\)/g)) {
        assert.ok(catalog[group]?.includes(target), `${name} references ${group}/${target}`);
      }
    }
  }
  assert.match(guide('skills', 'workspace-init'), /effective mode.*config mode/);
  assert.match(guide('agents', 'agent'), /\.aion\/runtime\/scripts\/index\.mjs/);
  assert.throws(() => guide('agents', '../rules/core'), /listGuides/);
});

test('mode survives replay and recovery, isolated by session and project', context => {
  const { hook, cwd } = project(context);
  const prompt = text => hook('UserPromptSubmit', { prompt: text }).hookSpecificOutput.additionalContext;
  assert.match(prompt('我回来了'), /interactive.*Recovered missing session state/);
  const replay = hook('SessionStart');
  assert.match(replay.hookSpecificOutput.additionalContext, /interactive/);
  assert.deepEqual(hook('SessionStart'), replay);
  assert.match(hook('SessionStart', { session_id: 'beta' }).hookSpecificOutput.additionalContext, /autonomous/);
  assert.match(project(context).hook('SessionStart').hookSpecificOutput.additionalContext, /autonomous/);
  rmSync(join(cwd, '.aion', 'trace.md'));
  assert.match(prompt('Explain /aion auto'), /interactive.*Recovered missing session state/);
  assert.ok(existsSync(join(cwd, '.aion', 'trace.md')));
  assert.match(prompt('/aion auto'), /autonomous/);
  assert.match(prompt('/aion interactive'), /interactive/);
  assert.match(prompt('I’m leaving!'), /autonomous/);
});

test('reject malformed hook payloads and cwd outside the project', context => {
  const { cwd, hook } = project(context);
  hook('SessionStart', '{', /JSON/);
  hook('Unknown', {}, /hook_event_name/);
  hook('SessionStart', { hook_event_name: 'Stop' }, /hook_event_name/);
  hook('SessionStart', { session_id: ' ' }, /session_id/);
  hook('UserPromptSubmit', { prompt: 12 }, /prompt/);
  hook('SessionStart', { cwd: '.' }, /absolute cwd/);
  hook('SessionStart', { cwd: dirname(cwd) }, /inside this project/);
  assert.equal(existsSync(join(cwd, '.aion')), false);
  hook('PreToolUse', {}, /tool_name/);
});

test('PreToolUse denies native agent tools and leaves ordinary tools alone', context => {
  const { hook } = project(context);
  for (const tool_name of ['Agent', 'Task', 'spawn_agent', 'followup_task', 'subagent', 'send_input',
    'collaboration.spawn_agent', 'collaboration_followup_task']) {
    const output = hook('PreToolUse', { tool_name }).hookSpecificOutput;
    assert.equal(output.hookEventName, 'PreToolUse');
    assert.equal(output.permissionDecision, 'deny', tool_name);
    assert.match(output.permissionDecisionReason, /Orca/);
  }
  assert.equal(hook('PreToolUse', { tool_name: 'Read' }), undefined);
});

function exploration(context, max_rounds = 0, comparison) {
  const { hook, cwd, run } = project(context);
  const start = hook('SessionStart').hookSpecificOutput.additionalContext;
  const session = start.match(/Exploration session: ([a-f0-9]{64})/)[1];
  const explore = (action, fields) => {
    const original = process.cwd();
    try {
      process.chdir(cwd);
      return exploreEvent({ task_id: 'latency', action, ...fields });
    } finally {
      process.chdir(original);
    }
  };
  const stop = fields => hook('Stop', fields);
  explore('start', { session, max_rounds, comparison, observation: 'p95 doubled',
    branches: ['cache', 'disk', 'queue'].map(branch_id => ({ branch_id,
      hypothesis: `${branch_id} adds latency`, prediction: `Bypassing ${branch_id} reduces p95` })) });
  explore('close');
  return { hook, explore, stop, run };
}

test('prompt guidance is short, repeatable and leaves the research state untouched', context => {
  const { hook, cwd } = project(context);
  const prompt = text => hook('UserPromptSubmit', { prompt: text, turn_id: 'stable' }).hookSpecificOutput.additionalContext;
  assert.doesNotMatch(hook('SessionStart').hookSpecificOutput.additionalContext, /guide\("checks"/);
  const ordinary = prompt('你好');
  assert.doesNotMatch(ordinary, /guide\("checks"/);
  const query = '检查多步预测的基线对比实验和竞争假设';
  const hint = prompt(query);
  assert.equal(hint, prompt(query));
  assert.equal(hint.match(/guide\("checks"/g).length, 2);
  assert.match(hint, /checkForecast/);
  assert.ok(hint.length - ordinary.length < 200);
  assert.equal(prompt('只改标题'), ordinary);
  assert.equal(hook('Stop'), undefined);
  assert.equal(existsSync(join(cwd, '.aion/memory/explore.json')), false);
  assert.equal(existsSync(join(cwd, '.aion/config.json')), false);
});

test('Stop suggests a discriminating test only after repeated stagnation within budget', context => {
  const { stop } = exploration(context);
  assert.doesNotMatch(stop({ turn_id: 'one' }).reason, /stalled/);
  assert.doesNotMatch(stop({ turn_id: 'two' }).reason, /stalled/);
  assert.match(stop({ turn_id: 'three' }).reason, /guide\("checks", "stalled"\)/);
  assert.equal(stop({ turn_id: 'three' }), undefined);
  assert.equal(stop({ turn_id: 'four' }), undefined);
});

test('a rolling forecast hint distinguishes observation arrival from fixed-origin replay', context => {
  const { hook } = project(context);
  hook('SessionStart');
  const prompt = 'Check my rolling forecast for leakage.';
  const hint = hook('UserPromptSubmit', { prompt }).hookSpecificOutput.additionalContext;
  assert.match(hint, /guide\("checks", "forecast"\)/);
  assert.match(hint, /rolling.*arriv/i);
  assert.match(hint, /fixed.*perturb/i);
  assert.doesNotMatch(hint, /guide\("checks", "comparison"\)/);
});

test('a tied exploration requests matched evidence without picking a winner', context => {
  const comparison = { metric: 'p95', direction: 'minimize', sample: 'trace', evaluator: 'timer' };
  const { stop, explore } = exploration(context, 0, comparison);
  for (const branch_id of ['cache', 'disk', 'queue']) {
    explore('result', { branch_id, status: 'supported', score: 0, evidence: branch_id, comparison });
  }
  assert.match(stop({ turn_id: 'one' }).reason, /tie.*guide\("checks", "comparison"\)/);
  assert.equal(stop({ turn_id: 'one' }), undefined);
  assert.equal(explore('result', { branch_id: 'disk', status: 'refuted', evidence: 'disk failed' }).next.action, 'compare');
  assert.equal(explore('result', { branch_id: 'cache', status: 'refuted', evidence: 'cache failed' }).next.branch_id, 'queue');
  assert.doesNotMatch(stop({ turn_id: 'two' }).reason, /tie/);
});

test('Stop follows project changes for an inherited session', context => {
  const { run, stop } = exploration(context);
  run(['config', 'mode', 'interactive']);
  assert.equal(stop({ turn_id: 'one' }), undefined);
  run(['config', 'mode', 'autonomous']);
  assert.equal(stop({ turn_id: 'two' }).decision, 'block');
});

test('Stop blocks only once per active round for the owning session', context => {
  const { stop, explore } = exploration(context);
  assert.equal(stop({ session_id: 'beta' }), undefined);
  assert.equal(stop({ stop_hook_active: true }), undefined);
  assert.equal(stop().decision, 'block');
  assert.equal(stop(), undefined);
  explore('advance', { round: 1 });
  assert.equal(stop().decision, 'block');
  assert.equal(stop(), undefined);
});

test('Stop respects the final budgeted round even before advance', context => {
  const { stop, explore } = exploration(context, 2);
  assert.equal(stop().decision, 'block');
  assert.equal(explore('advance', { round: 1 }).state.frontier.status, 'active');
  assert.equal(stop(), undefined);
});

test('Stop waits for external decisions, explicit resume and autonomous mode', context => {
  const { stop, explore, hook } = exploration(context);
  explore('report', { round: 1, strategy: 'bypass', evidence: 'trace-1', externalDecision: 'raise budget?' });
  assert.equal(stop(), undefined);
  explore('resolve', { resolution: 'declined' });
  explore('interrupt');
  assert.equal(stop(), undefined);
  explore('resume');
  hook('UserPromptSubmit', { prompt: '/aion interactive' });
  assert.equal(stop(), undefined);
  hook('UserPromptSubmit', { prompt: '/aion auto' });
  assert.equal(stop().decision, 'block');
});

test('distinct idle turns advance silent rounds once and repeated older turns have no effect', context => {
  const { stop, explore } = exploration(context);
  assert.equal(stop({ turn_id: 'one' }).decision, 'block');
  assert.equal(stop({ turn_id: 'one' }), undefined);
  assert.equal(stop({ turn_id: 'two' }).decision, 'block');
  assert.equal(stop({ turn_id: 'one' }), undefined);
  assert.equal(stop({ turn_id: 'three', stop_hook_active: true }), undefined);
  assert.equal(stop({ turn_id: 'three' }).decision, 'block');
  assert.equal(stop({ turn_id: 'four' }), undefined);
  assert.equal(explore('resume').state.frontier.status, 'exhausted');
});

test('an interruption persists through idle turns until an explicit session resume', context => {
  const { hook, stop } = exploration(context);
  assert.equal(stop({ interrupted: true }), undefined);
  assert.equal(stop({ turn_id: 'one' }), undefined);
  hook('UserPromptSubmit', { session_id: 'beta', prompt: '/aion resume' });
  assert.equal(stop({ turn_id: 'two' }), undefined);
  hook('UserPromptSubmit', { prompt: '/aion resume' });
  assert.equal(stop({ turn_id: 'three' }).decision, 'block');
  hook('UserPromptSubmit', { prompt: '/aion pause' });
  assert.equal(stop({ turn_id: 'four' }), undefined);
});

test('delayed prompt replay cannot undo a newer mode or resume a paused task', context => {
  const { hook, stop } = exploration(context);
  const prompt = (turn_id, text) => hook('UserPromptSubmit', { turn_id, prompt: text }).hookSpecificOutput.additionalContext;
  assert.match(prompt('one', '/aion auto'), /autonomous/);
  assert.match(prompt('two', '/aion interactive'), /interactive/);
  assert.match(prompt('one', '/aion auto'), /interactive/);
  prompt('three', '/aion auto');
  prompt('four', '/aion resume');
  prompt('five', '/aion pause');
  prompt('four', '/aion resume');
  assert.equal(stop(), undefined);
  prompt('six', '/aion resume');
  prompt('five', '/aion pause');
  assert.equal(stop().decision, 'block');
});

test('a repeated prompt cannot override a reset when the delivery ID changes', context => {
  const { run, hook } = project(context);
  const prompt = (text, ids) => hook('UserPromptSubmit', { prompt: text, ...ids }).hookSpecificOutput.additionalContext;
  assert.match(prompt('/aion auto', { turn_id: 1 }), /autonomous/);
  run(['config', 'mode', 'interactive']);
  assert.match(prompt('/aion default', { turn_id: 2 }), /interactive/);
  assert.match(prompt('/aion auto', { turn_id: 1, event_id: 'retry' }), /interactive/);
  assert.match(prompt('/aion auto', { prompt_id: 1, event_id: 'first' }), /autonomous/);
  assert.match(prompt('/aion default', { turn_id: 3 }), /interactive/);
  assert.match(prompt('/aion auto', { prompt_id: 1, event_id: 'second' }), /interactive/);
  assert.match(prompt('/aion auto', { event_id: 'first' }), /interactive/);
  assert.match(prompt('next', {}), /interactive/);
});
