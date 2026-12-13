import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { guide, listGuides } from '../scripts/guide.mjs';

const source = fileURLToPath(new URL('../', import.meta.url));
const hosts = new Map([['codex', '.codex/hooks.json'], ['claude', '.claude/settings.local.json']]);
const events = ['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'Stop'];

test('packed AION initializes both hosts offline through Magpie', context => {
  const root = realpathSync(mkdtempSync('/tmp/aion-magpie-'));
  context.after(() => rmSync(root, { recursive: true, force: true }));
  const cwd = join(root, "project's workspace");
  const home = join(root, 'home');
  const prefix = join(root, 'prefix');
  const bin = join(prefix, 'bin');
  for (const dir of [cwd, home, bin]) mkdirSync(dir, { recursive: true });
  symlinkSync(process.execPath, join(bin, 'node'));
  for (const name of ['npm', 'npx']) {
    symlinkSync(execFileSync('/usr/bin/which', [name], { encoding: 'utf8' }).trim(), join(bin, name));
  }
  const env = {
    HOME: home, CFFIXED_USER_HOME: home, CODEX_HOME: join(home, '.codex'),
    XDG_CONFIG_HOME: join(home, '.config'), CLAUDE_CONFIG_DIR: join(home, '.claude'),
    TMPDIR: root, PATH: `${bin}:/usr/bin:/bin`, npm_config_prefix: prefix,
    npm_config_cache: join(root, 'cache'), npm_config_offline: 'true', npm_config_ignore_scripts: 'true',
    MAGPIE_BIN: process.env.MAGPIE_BIN || '/Applications/magpie.app/Contents/MacOS/magpie',
  };
  const run = (file, args, input, project = cwd) => execFileSync(file, args, {
    cwd: project, env, input, encoding: 'utf8', timeout: 90000, stdio: 'pipe',
  }).trim();
  const [pack] = JSON.parse(run('npm', ['pack', source, '--ignore-scripts', '--pack-destination', root, '--json']));
  for (const { path } of pack.files) {
    assert.doesNotMatch(path, /^(?:\.aion\/|\.opencode\/(?:trace\.md|memory\/(?!template\/)))/);
  }
  const packageArgs = ['--yes', `--package=${join(root, pack.filename)}`, 'aion'];
  const aion = (...args) => run('npx', [...packageArgs, ...args]);
  assert.equal(aion('--version'), pack.version);
  for (const command of ['install', 'guide', 'hook', 'sync', 'dispatch', 'review', 'status', 'report', 'explore', 'reflect',
    'checks', 'forecast']) {
    assert.throws(() => aion(command), /Expected init or config/);
  }

  const read = path => readFileSync(join(cwd, path), 'utf8');
  const snapshot = () => [home, cwd].flatMap(dir => readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter(entry => entry.isFile()).map(entry => {
      const path = join(entry.parentPath, entry.name);
      return [path, readFileSync(path)];
    }));
  const before = snapshot();
  const preview = JSON.parse(aion('init', '--dry-run'));
  assert.deepEqual(Object.keys(preview).sort(), ['hooks', 'kind', 'need', 'version']);
  assert.equal(preview.kind, 'magpie-project');
  assert.equal(preview.version, 1);
  assert.deepEqual(Object.keys(preview.need), ['hooks']);
  assert.equal(preview.need.hooks.length, 4);
  const names = preview.need.hooks.map(hook => hook.name).sort();
  assert.equal(new Set(names).size, 4);
  const agents = [...hosts.keys()].sort();
  assert.deepEqual(preview.hooks, Object.fromEntries(names.map(name => [name, agents])));
  assert.deepEqual(snapshot(), before);
  assert.deepEqual(readdirSync(cwd), []);
  const magpie = (...args) => run(env.MAGPIE_BIN, ['library', 'project', ...args]);
  const instruction = 'Keep the project vocabulary.';
  const unrelated = { name: 'keep-start', event: 'session-start', command: 'echo keep', timeout: 10 };
  run(env.MAGPIE_BIN, ['library', 'project', 'apply', '-', cwd], JSON.stringify({
    kind: 'magpie-project', version: 1, instr: instruction, instrAgents: [...hosts.keys()],
    hooks: { [unrelated.name]: ['codex'] }, need: { hooks: [unrelated] },
  }));
  mkdirSync(join(cwd, '.claude'), { recursive: true });
  const localHook = { matcher: 'startup', hooks: [{ type: 'command', command: 'echo local', timeout: 20 }] };
  const settings = JSON.stringify({
    env: { KEEP: 'original' }, permissions: { allow: ['Read'] }, hooks: { SessionStart: [localHook] },
  });
  writeFileSync(join(cwd, hosts.get('claude')), settings);
  const skill = '.agents/skills/ztxtech-aion';
  mkdirSync(join(cwd, skill), { recursive: true });
  writeFileSync(join(cwd, skill, 'SKILL.md'), 'local changes');
  const instructions = ['AGENTS.md', 'CLAUDE.md'];
  const files = [...hosts.values(), ...instructions, `${skill}/SKILL.md`];
  const originals = files.slice(2).map(read);
  const init = targets => {
    const result = JSON.parse(aion('init', '--agents', targets.join(',')));
    assert.deepEqual(result.agents, targets);
    assert.equal(result.verified, true);
    assert.equal(result.hookActivation, 'unverified');
    assert.equal(result.memory, join(cwd, '.aion/memory'));
    assert.ok(existsSync(join(result.memory, 'initial-prompt.md')));
    assert.deepEqual(files.slice(2).map(read), originals);
    assert.equal(existsSync(join(cwd, '.claude/skills/ztxtech-aion')), false);
    return result.added.sort();
  };
  assert.deepEqual(init(['codex']), names);
  assert.equal(read(hosts.get('claude')), settings);
  const codex = read(hosts.get('codex'));
  assert.deepEqual(init(['claude']), names);
  assert.equal(read(hosts.get('codex')), codex);
  const exported = JSON.parse(magpie('export', cwd));
  assert.equal(exported.instr, instruction);
  assert.deepEqual([...exported.instrAgents].sort(), agents);
  assert.deepEqual(exported.skills ?? {}, {});
  assert.deepEqual(exported.need.skills ?? [], []);
  assert.deepEqual(Object.keys(exported.hooks).sort(), [...names, unrelated.name].sort());
  assert.deepEqual(exported.hooks[unrelated.name], ['codex']);
  assert.equal(exported.need.hooks.length, 5);
  for (const hook of [...preview.need.hooks, unrelated]) {
    const saved = exported.need.hooks.find(item => item.name === hook.name);
    assert.equal(saved.command, hook.command);
    assert.equal(saved.event, hook.event);
    assert.equal(saved.timeout, hook.timeout);
    if (hook !== unrelated) assert.deepEqual([...exported.hooks[hook.name]].sort(), agents);
  }
  const applied = files.map(read);
  assert.deepEqual(JSON.parse(aion('config', 'mode', 'interactive')), { mode: 'interactive' });
  assert.deepEqual(init(agents), []);
  assert.deepEqual(JSON.parse(aion('config')), { mode: 'interactive' });
  assert.deepEqual(files.map(read), applied);
  assert.deepEqual(JSON.parse(magpie('export', cwd)), exported);
  const restored = JSON.parse(read(hosts.get('claude')));
  assert.equal(restored.env.KEEP, 'original');
  assert.deepEqual(restored.permissions, { allow: ['Read'] });
  assert.ok(restored.hooks.SessionStart.some(group => group.matcher === localHook.matcher));
  assert.deepEqual(restored.hooks.SessionStart.find(group => group.matcher === localHook.matcher), localHook);
  const fresh = join(root, 'fresh');
  mkdirSync(fresh);
  const first = JSON.parse(run('npx', [...packageArgs, 'init'], undefined, fresh));
  assert.equal(first.added.length, 4);
  assert.deepEqual(first.agents, agents);
  const clean = JSON.parse(magpie('export', fresh));
  assert.equal(clean.need.hooks.length, 4);
  assert.ok(!clean.instr);
  assert.deepEqual(clean.skills ?? {}, {});
  for (const path of [...instructions, '.agents/skills', '.claude/skills', '.codex/skills']) {
    assert.equal(existsSync(join(fresh, path)), false, path);
  }
  for (const file of hosts.values()) {
    const { hooks } = JSON.parse(readFileSync(join(fresh, file), 'utf8'));
    assert.deepEqual(Object.keys(hooks).sort(), [...events].sort());
    for (const event of events) assert.equal(hooks[event].flatMap(group => group.hooks).length, 1);
  }
  const conflict = join(root, 'conflict');
  mkdirSync(join(conflict, '.codex'), { recursive: true });
  const inherited = join(conflict, hosts.get('codex'));
  const plan = JSON.parse(run('npx', [...packageArgs, 'init', '--dry-run'], undefined, conflict));
  const start = plan.need.hooks.find(hook => hook.event === 'session-start');
  for (const command of ['node /old/bin/aion.mjs hook SessionStart', preview.need.hooks[0].command, start.command]) {
    const hook = { type: 'command', command, timeout: start.timeout };
    const original = JSON.stringify({ hooks: { SessionStart: [{ hooks: [hook] }] } });
    writeFileSync(inherited, original);
    assert.throws(() => run('npx', [...packageArgs, 'init'], undefined, conflict), /Conflicting AION hook/);
    assert.equal(readFileSync(inherited, 'utf8'), original);
    assert.equal(existsSync(join(conflict, '.aion')), false);
  }
  rmSync(inherited);
  start.command = 'echo custom';
  run(env.MAGPIE_BIN, ['library', 'project', 'apply', '-', conflict], JSON.stringify(plan));
  const conflictingExport = JSON.parse(magpie('export', conflict));
  assert.throws(() => run('npx', [...packageArgs, 'init'], undefined, conflict), /Conflicting Magpie definition/);
  assert.deepEqual(JSON.parse(magpie('export', conflict)), conflictingExport);
  assert.equal(existsSync(join(conflict, '.aion')), false);
  const stale = join(root, 'stale');
  mkdirSync(stale);
  const legacy = { name: 'legacy-start', event: 'session-start', command: 'node /old/bin/aion.mjs hook SessionStart', timeout: 10 };
  run(env.MAGPIE_BIN, ['library', 'project', 'apply', '-', stale], JSON.stringify({
    kind: 'magpie-project', version: 1, hooks: { [legacy.name]: ['codex'] }, need: { hooks: [legacy] },
  }));
  const staleExport = JSON.parse(magpie('export', stale));
  const staleFile = join(stale, hosts.get('codex'));
  rmSync(staleFile);
  assert.throws(() => run('npx', [...packageArgs, 'init'], undefined, stale), /Conflicting AION hook/);
  assert.deepEqual(JSON.parse(magpie('export', stale)), staleExport);
  assert.equal(existsSync(staleFile), false);
  assert.equal(existsSync(join(stale, '.aion')), false);
  const handler = '.aion/runtime/scripts/hook.mjs';
  writeFileSync(join(fresh, handler), 'local changes');
  assert.throws(() => run('npx', [...packageArgs, 'init'], undefined, fresh), /Local changes/);
  assert.equal(readFileSync(join(fresh, handler), 'utf8'), 'local changes');
  assert.deepEqual(JSON.parse(magpie('export', fresh)), clean);

  rmSync(env.npm_config_cache, { recursive: true });
  assert.equal(existsSync(join(bin, 'aion')), false);
  assert.equal(read('.aion/runtime/docs/HOST.md'), readFileSync(join(source, 'docs/HOST.md'), 'utf8'));
  const local = '.aion/runtime/bin/aion.mjs';
  assert.equal(JSON.parse(run('node', [local, 'config', 'mode', 'autonomous'])).mode, 'autonomous');
  assert.equal(JSON.parse(run('node', [local, 'config'])).mode, 'autonomous');
  const runtime = JSON.parse(run('node', ['--input-type=module', '-e', `
    import assert from 'node:assert/strict';
    import { checkForecast, guide, listGuides, selectChecks } from './.aion/runtime/scripts/index.mjs';
    assert.deepEqual(selectChecks('Run a fixed-origin forecast'), ['forecast']);
    const fixed = { horizon: 2, variables: ['load'], values: [[4], [5]] };
    assert.equal(checkForecast({ ...fixed, fixedOriginReplay: [[4], [5]] }).ok, true);
    assert.equal(checkForecast({ ...fixed, fixedOriginReplay: [[4], [9]] }).ok, false);
    console.log(JSON.stringify(Object.entries(listGuides()).flatMap(([section, names]) =>
      names.map(name => [section, name, guide(section, name)]))));
  `]));
  assert.deepEqual(runtime, Object.entries(listGuides()).flatMap(([section, names]) =>
    names.map(name => [section, name, guide(section, name)])));
  for (const [agent, file] of hosts) {
    assert.ok(read(agent === 'codex' ? 'AGENTS.md' : 'CLAUDE.md').includes(instruction));
    const { hooks } = JSON.parse(read(file));
    for (const event of events) {
      const commands = hooks[event].flatMap(group => group.hooks).filter(hook => hook.type === 'command');
      const keep = agent === 'codex' && event === 'SessionStart';
      assert.equal(commands.filter(item => item.command === unrelated.command).length, keep ? 1 : 0);
      const registered = commands.filter(item => item.command !== unrelated.command && item.command !== 'echo local');
      assert.equal(registered.length, 1, `${agent}/${event}`);
      const { command } = registered[0];
      assert.ok(preview.need.hooks.some(item => item.command === command));
      assert.ok(command.includes(handler));
      assert.ok(!command.includes(source));
      assert.doesNotMatch(command, /_npx/);
      const input = { cwd, hook_event_name: event, session_id: agent, prompt: '/aion interactive', tool_name: 'Agent' };
      const output = run('/bin/sh', ['-c', command], JSON.stringify(input));
      if (event === 'Stop') assert.equal(output, '');
      else {
        const result = JSON.parse(output).hookSpecificOutput;
        assert.equal(result.hookEventName, event);
        if (event === 'PreToolUse') assert.equal(result.permissionDecision, 'deny');
        if (event === 'UserPromptSubmit') {
          assert.match(result.additionalContext, /interactive/);
          const query = { ...input, prompt: '检查多变量预测输出和回测起点' };
          const next = JSON.parse(run('/bin/sh', ['-c', command], JSON.stringify(query))).hookSpecificOutput;
          assert.match(next.additionalContext, /interactive.*\nguide\("checks", "forecast"\).*checkForecast/);
          assert.equal(existsSync(join(cwd, '.aion/memory/explore.json')), false);
        }
      }
    }
  }
  assert.deepEqual(files.map(read), applied);
});
