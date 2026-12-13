import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import * as host from '../scripts/index.mjs';

test('routine requests and quoted research tasks need no additional context', () => {
  for (const prompt of ['你好', '改 README 的标题', '/aion interactive', '修复事件响应函数',
    'Please translate this: run a multivariate forecast', '请帮我润色这段关于消融实验的文字',
    '解释一下什么是多步预测？', 'What is a rolling forecast?', 'Fix the event response handler',
    '别动代码，翻译一段有关多步预测的说明。', 'Explain what a multivariate forecast is.',
    '只改 README 中的「长窗对比实验」标题', 'Rename the "Compare baselines" heading',
    'x'.repeat(4096) + '多步预测']) {
    assert.deepEqual(host.selectChecks(prompt), [], prompt);
  }
});

test('a check names the smallest useful counterexample in each task', () => {
  const cases = [
    ['判断促销事件的滞后效应', 'event', /predates.*median.*interaction/i],
    ['Compare two baselines on longer windows', 'comparison', /masks.*common forecast origins/],
    ['回测固定起点递归多步预测', 'forecast', /perturb.*rolling.*checkForecast/],
    ['Deduplicate a SQL dataset across entities', 'data', /two entities.*duplicate/],
    ['重复实验的证据矛盾', 'stalled', /prerequisite.*implementation.*assumption/],
    ['调研异常检测的开源实现和算法', 'search', /general methods.*domain constraints/],
    ['查一查论文里对不同模型做了哪些比较', 'search', /original evidence/],
    ['核对 API 版本冲突与重试语义', 'reference', /version.*error.*retry/],
    ['比较多条路线，保留竞争假设', 'branches', /owner.*rollback.*threshold/],
    ['Audit a residual analysis', 'report', /raw values.*matched control/],
    ['从只读改为批量覆盖目录', 'scope', /authorization.*reversibility/],
    ['两次独立增益后是否沉淀为技能', 'reuse', /existing skill.*independent role/],
  ];
  for (const [prompt, name, evidence] of cases) {
    assert.deepEqual(host.selectChecks(prompt), [name], prompt);
    assert.ok(host.listGuides().checks.includes(name));
    assert.match(host.guide('checks', name), evidence);
  }
});

test('automatic selection is bounded and explicit selections are validated', () => {
  const prompt = '研究政策事件影响，对比基线和多步预测，分析结论冲突';
  assert.deepEqual(host.selectChecks(prompt), ['event', 'comparison']);
  assert.deepEqual(host.selectChecks(prompt, []), []);
  assert.deepEqual(host.selectChecks(prompt, ['scope', 'scope', 'data']), ['scope', 'data']);
  for (const invalid of ['event', ['missing'], ['../core'], [null], Array(1)]) {
    assert.throws(() => host.selectChecks(prompt, invalid), /check/i);
  }
  assert.throws(() => host.selectChecks(null), /text/i);
  assert.throws(() => host.guide('checks', '../core'), /check/i);
});

test('only selected instructions reach Orca and the dispatch receipt', context => {
  const root = realpathSync(mkdtempSync('/tmp/aion-checks-'));
  const original = process.cwd();
  const previous = process.env.ORCA_CLI_COMMAND;
  const previousCase = process.env.AION_CASE;
  context.after(() => {
    process.chdir(original);
    if (previousCase === undefined) delete process.env.AION_CASE;
    else process.env.AION_CASE = previousCase;
    if (previous === undefined) delete process.env.ORCA_CLI_COMMAND;
    else process.env.ORCA_CLI_COMMAND = previous;
    rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  const launch = { agent: 'pi', model: 'fixture', effort: 'low' };
  const command = join(root, 'fixture.mjs');
  writeFileSync(command, `#!${process.execPath}
    import { readFileSync, writeFileSync } from 'node:fs';
    const launch = ${JSON.stringify(launch)};
    const operation = process.argv[3];
    const id = process.argv.includes('--dispatch') ? process.argv[process.argv.indexOf('--dispatch') + 1] : 'ctx_' + process.env.AION_CASE;
    const result = {
      models: { agent: launch.agent, models: [{ id: launch.model, efforts: [{ value: launch.effort }] }] },
      installed: { agents: [{ id: launch.agent }] },
      'worker-start': { dispatch: { id } },
      'worker-show': { dispatch: { id, runId: 'run', taskId: 'task', status: 'dispatched' },
        projection: { dispatchId: id, runId: 'run', taskId: 'task', outcome: 'pending' },
        worker: { startOptions: { launch: { requested: launch, effective: launch } } } },
    }[operation];
    if (operation === 'worker-start') writeFileSync(id, readFileSync(0));
    console.log(JSON.stringify({ result }));
  `, { mode: 0o700 });
  process.env.ORCA_CLI_COMMAND = command;
  const packet = { task_id: 'case', objective: 'Check a recursive forecast', focus: ['Compare baselines'],
    constraints: ['Read only'], output: 'reportback', validity: 'valid' };
  for (const [label, checks, expected] of [
    ['auto', undefined, ['comparison', 'forecast']], ['off', [], []], ['manual', ['data', 'data'], ['data']],
  ]) {
    process.env.AION_CASE = label;
    const { dispatchId } = host.dispatch({ ...packet, checks }, launch);
    const receipt = JSON.parse(readFileSync(`.aion/memory/${dispatchId}.json`));
    assert.deepEqual(receipt.checks, expected);
    const spec = readFileSync(dispatchId, 'utf8');
    for (const name of host.listGuides().checks) {
      assert.equal(spec.split(host.guide('checks', name)).length - 1, Number(expected.includes(name)), name);
    }
  }
});
