import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [baseline, candidate = '.', count = '30'] = process.argv.slice(2);
const samples = Number(count);
assert.ok(baseline && Number.isSafeInteger(samples) && samples > 0,
  'Usage: node test/hook-benchmark.mjs baseline-root [candidate-root] [samples]');
const events = [
  ['start', 'SessionStart', {}],
  ['ordinary', 'UserPromptSubmit', { prompt: '请把 README 的标题改短' }],
  ['research', 'UserPromptSubmit', { prompt: '核查递归预测的未来泄漏，对比长窗与短窗基线' }],
  ['read', 'PreToolUse', { tool_name: 'Read' }],
  ['stop', 'Stop', {}],
];
const root = realpathSync(mkdtempSync('/tmp/aion-hook-bench-'));
const results = [];
try {
  const sentinel = join(root, 'orca-probe');
  writeFileSync(sentinel, '#!/bin/sh\ntouch "$HOME/orca-called"\nexit 1\n', { mode: 0o700 });
  const builds = [baseline, candidate].map((path, index) => {
    const cwd = join(root, index ? 'candidate' : 'baseline');
    mkdirSync(cwd);
    return { cwd, entry: resolve(path, 'scripts/hook.mjs'),
      env: { HOME: cwd, CFFIXED_USER_HOME: cwd, ORCA_CLI_COMMAND: sentinel, PATH: '/usr/bin:/bin' } };
  });
  for (const [label, event, fields] of events) {
    const measurements = [[], []];
    const outputs = [];
    for (let round = -2; round < samples; round++) {
      for (const index of round % 2 ? [1, 0] : [0, 1]) {
        const { cwd, env, entry } = builds[index];
        const input = JSON.stringify({ cwd, hook_event_name: event, session_id: 'bench', ...fields });
        const start = performance.now();
        const output = execFileSync(process.execPath, [entry, event, cwd],
          { cwd, env, input, encoding: 'utf8', timeout: 10000 });
        const elapsed = performance.now() - start;
        const context = output ? JSON.parse(output).hookSpecificOutput.additionalContext : '';
        if (round >= 0) measurements[index].push(elapsed);
        if (outputs[index] !== undefined) assert.equal(context, outputs[index]);
        outputs[index] = context;
      }
    }
    if (label !== 'research') assert.equal(outputs[0], outputs[1], label);
    for (const [index, times] of measurements.entries()) {
      times.sort((left, right) => left - right);
      const quantile = fraction => {
        const rank = fraction * (samples - 1);
        const low = Math.floor(rank);
        return Number((times[low] + (times[Math.ceil(rank)] - times[low]) * (rank - low)).toFixed(2));
      };
      results.push({ event: label, build: index ? 'candidate' : 'baseline',
        medianMs: quantile(0.5), p95Ms: quantile(0.95), characters: [...outputs[index]].length,
        suggestions: outputs[index].match(/guide\("checks"/g)?.length ?? 0 });
    }
  }
  for (const { cwd } of builds) {
    assert.equal(existsSync(join(cwd, 'orca-called')), false);
    assert.equal(existsSync(join(cwd, '.aion/memory/explore.json')), false);
  }
  console.log(JSON.stringify({ node: process.version, samples, orcaCalls: 0, results }, null, 2));
} finally {
  rmSync(root, { recursive: true, force: true });
}
