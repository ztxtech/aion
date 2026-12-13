const checks = {
  event: {
    signals: [/事件|冲击|干预|变点|政策|促销|\b(?:event|intervention|shock|change[ -]?point|promotion)\b/i,
      /归因|效应|影响|前后|滞后|响应窗|因果|\b(?:effects?|impact|lag|response window|causal|attribution|before and after)\b/i],
    hint: "核对事件前趋势、响应滞后和局部差值，用中位数复查极端值的影响。",
    action: "Check whether the effect predates the event. Compare levels and relative changes over aligned local windows. Check the median and MAD or IQR, sample size and outliers. State affected variables, direction, lag, duration and decay. Separate trend, seasonality, volatility and regime shifts. Record change-point evidence for detected events or time, seed and boundaries for injected ones. Test interactions with other events and variables. Leave weak attribution inconclusive.",
  },
  comparison: {
    signals: [/消融|基线|长窗|短窗|历史窗口|多窗口|评估器|\b(?:ablations?|baselines?|lookbacks?|history lengths?|longer windows?|evaluators?)\b/i,
      /实验|对照|对比|评估|比较|提升|增益|更好|验证|成绩|归因|回测|\b(?:experiments?|compar\w+|evaluate|gain|better|versus|vs|backtest|benchmark|scores?)\b/i],
    hint: "用共同样本和同一评估器重放基线，核对掩码、聚合顺序、耗时和成本。",
    action: "Replay one prediction through both scoring paths before attributing a gain. Check masks and aggregation order, then share one evaluator. Freeze metric, direction, sample and evaluator IDs in the comparison. Compare windows on common forecast origins so a longer history cannot silently exclude hard cases. Record latency, compute and the rollback threshold. Check held-out sample IDs independently of seeds.",
  },
  forecast: {
    signals: [/预测|回测|时序外推|\b(?:forecast\w*|backtest\w*|multi-step prediction)\b/i,
      /多步|多变量|时间序列|时序|滚动|起点|未来|区间|泄漏|泄露|步长|序列|输出|窗口|递归|\d+\s*(?:天|步|小时)|\b(?:horizon|rolling|recursive|origins?|multivariate|multi-step|time[ -]series|future|intervals?|leakage|outputs?|steps?|hours?|days?)\b/i],
    hint: "用 checkForecast 核验矩阵和变量关系。固定起点再扰动未来真值，滚动预测按观测到达时间复查。",
    action: "At a fixed origin, perturb hidden targets for a replay, and at rolling origins use observations only as they arrive. Keep the replay deterministic and investigate any change in direct or recursive predictions. Verify the variable order against the source schema. Use checkForecast for horizon, column counts, bounds and inequalities. Recheck units, volatility, regime and uncertainty before accepting an output.",
  },
  data: {
    signals: [/加载器|数据集|数据源|数据表|时序数据|数据库|\b(?:sql|dataloaders?|datasets?|data loaders?|csv|parquet)\b/i,
      /接入|采样|重复|去重|切分|实体|泄漏|填补|时间戳|窗口|\b(?:ingest\w*|duplicates?|dedup\w*|joins?|split\w*|sampling|entities|imput\w*|timestamps?|leakage)\b/i],
    hint: "用同刻两实体和一条重复记录测试主键，区分训练专用字段与当时可见字段。",
    action: "Define entity and timestamp keys, timezone, ordering, join cardinality, duplicate policy, sampling and imputation. Replay two entities sharing one timestamp plus a duplicate. Check entity counts and the normalized interface. Fit transformations on training data only. Compare training-only fields with the values actually available at inference.",
  },
  stalled: {
    signals: [/连续.{0,6}(?:失败|无提升|没提升|没有改善)|反复调参|证据矛盾|结论冲突|结果相反|\b(?:failed twice|repeated failures?|no improvement|conflicting evidence|contradictory results?)\b/i],
    hint: "先区分实现故障和假设失败，找能推翻当前解释的最小复测，再决定回退到哪一步。",
    action: "Reopen the original evidence and run one discriminating test. Separate a missing prerequisite, an implementation defect and a failed assumption. Record what would refute each explanation. If the premise fails, revisit dependent work and pass the smallest missing proof to the responsible role. Keep existing interruption and budget limits.",
  },
  search: {
    signals: [/调研|文献|检索|查找|查一[查下]|搜集|搜索|\b(?:survey|literature|search|research|find)\b/i,
      /方法|论文|基准|模型|算法|技术路线|开源实现|\b(?:methods?|papers?|benchmarks?|models?|algorithms?|implementations?|approaches)\b/i],
    hint: "先查通用方法，再查领域机制，最后交叉验证。列出可能遗漏的方法族和排除依据。",
    action: "Compare general methods with domain constraints, then test their intersection. Follow the five axes in the search guide. Look for missing families such as mechanistic, optimization, causal, retrieval and hybrid methods. Split plausible families into distinct approaches and trace their original evidence. Explain exclusions and stop expanding when no decision would change.",
  },
  reference: {
    signals: [/接口|官方文档|\b(?:api|sdk|official docs?)\b/i,
      /版本冲突|接口选型|重试语义|兼容性|\b(?:version mismatch|version conflict|retry semantics|compatibility)\b/i],
    hint: "核对实际版本和官方目录中的限制、错误与重试语义，标出尚未核实的页面。",
    action: "Check the installed version and the matching reference index when permitted. Verify limits, error behavior, retry semantics and idempotency in the relevant official pages. Record unverified pages and stop when the remaining uncertainty cannot change the decision.",
  },
  branches: {
    signals: [/多条路线|多种方案|多种假设|候选方案|竞争假设|多个分支|排行榜|公开榜单|\b(?:competing hypotheses|alternative approaches|candidate routes|parallel branches|leaderboard)\b/i],
    hint: "为每条路线写下首个反证、负责人、合并门槛和回退点，比较同层证据后再深挖。",
    action: "Give each live branch an owner, a falsification test and a rollback point. Define the merge threshold before results arrive. Match branch and objection IDs against the TODO list to find missing actions. Compare first-wave evidence before deepening. If public solutions are allowed, compare an independent baseline with a reproducible public approach. Keep unanswered alternatives visible.",
  },
  report: {
    signals: [/实验报告|论文结果|消融表|误差分析|结果图|图表分析|\b(?:experiment(?:al)? report|ablation table|residual analysis|error analysis|result plots?)\b/i],
    hint: "从图中找反常切片，回到原始记录复测，区分已证实的现象和待验证的归因。",
    action: "Trace each claim to a saved result. Compare the plot with its raw values and identify the slice, entity or horizon driving the change. Re-test an alternative explanation with a matched control. State the finding next to the figure, mark attribution separately and return contradictory evidence to the relevant branch.",
  },
  scope: {
    signals: [/批量覆盖|递归删除|全局改写|从只读.{0,8}写入|\b(?:bulk overwrite|recursive deletion|overwrite all|read-only to write)\b/i],
    hint: "操作范围变了，重新核对目标、授权、可逆性和最小改动范围。",
    action: "Reassess the action when the target expands from one file to a directory or from inspection to mutation. Identify affected resources, authorization, reversibility and the narrowest sufficient action. A prior read or a previous scope check cannot authorize new writes.",
  },
  reuse: {
    signals: [/重复收益|多次改善|独立增益|反复验证|\b(?:repeated gains?|replicated improvements?)\b/i,
      /沉淀|复用|技能|职责|\b(?:reuse|skill|role)\b/i],
    hint: "复查独立增益和职责缺口，再决定是否保留经验、补现有技能或建议新职责。",
    action: "Check that the gains replicate on independent cases. Explain whether to keep a local finding, extend an existing skill or propose an independent role for an uncovered responsibility. Retain the two-trial RSI gate and obtain authorization before adoption.",
  },
};

export const checkNames = Object.freeze(Object.keys(checks));

export function selectChecks(text, requested) {
  if (typeof text !== "string") throw new Error("Expected task text.");
  if (requested !== undefined) {
    if (!Array.isArray(requested) || [...requested].some(name => !checkNames.includes(name))) {
      throw new Error('Unknown research check. Use listGuides().checks.');
    }
    return [...new Set(requested)];
  }
  const sample = text.slice(0, 4096).trim();
  const wording = /(?:^|[，,。]\s*)(?:请\s*)?(?:帮我\s*)?(?:只|仅)?(?:翻译|润色|改写)|^(?:please\s+)?(?:translate|proofread|rephrase|rename)\b/i;
  const definition = /^(?:请)?(?:解释一下|什么是)|^(?:please\s+)?(?:what is|what are|explain what|define)\b/i;
  const heading = /^(?:请)?(?:帮我)?(?:只|仅)?(?:改|修改|调整|重命名).{0,100}(?:标题|文件名)/;
  if (wording.test(sample) || definition.test(sample) || heading.test(sample)) return [];
  return checkNames.filter(name => checks[name].signals.every(pattern => pattern.test(sample))).slice(0, 2);
}

export function checkGuide(name) {
  if (!checkNames.includes(name)) throw new Error('Use listGuides() to list supported checks.');
  return checks[name].action;
}

export function promptChecks(text) {
  const selected = selectChecks(text);
  if (!selected.length) return '';
  const chinese = /[\u3400-\u9fff]/.test(text.slice(0, 4096));
  return selected.map(name => {
    const { action, hint } = checks[name];
    return `guide("checks", "${name}") ${chinese ? hint : action.split('. ')[0] + '.'}`;
  }).join('\n');
}
