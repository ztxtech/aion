<p align="center">
  <img src="docs/static/images/aion-banner.gif" alt="AION · 时间序列由历史观测延伸到预测区间" width="100%">
</p>

<h1 align="center">AION · 时间序列研究框架</h1>

<p align="center">
  <a href="README.md">English</a> &nbsp;·&nbsp; <strong>简体中文</strong>
</p>

<p align="center">
  <a href="#快速开始"><img src="https://img.shields.io/badge/快速开始-7C3AED?style=for-the-badge" alt="快速开始"></a>
  <a href="#orca-调度"><img src="https://img.shields.io/badge/Orca%20调度-0369A1?style=for-the-badge" alt="Orca 调度"></a>
  <a href="https://ztxtech.github.io/aion/"><img src="https://img.shields.io/badge/项目主页-0F766E?style=for-the-badge" alt="项目主页"></a>
  <a href="https://arxiv.org/abs/2605.25045"><img src="https://img.shields.io/badge/arXiv-2605.25045-B31B1B?style=for-the-badge&amp;logo=arxiv&amp;logoColor=white" alt="arXiv 2605.25045"></a>
  <a href="https://www.npmjs.com/package/@ztxtech/aion"><img src="https://img.shields.io/npm/v/@ztxtech/aion?style=for-the-badge&amp;logo=npm&amp;logoColor=white&amp;color=CB3837" alt="npm 版本"></a>
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-20%2B-417E38?logo=nodedotjs&amp;logoColor=white" alt="Node.js 20+"></a>
  <a href="https://github.com/yetone/magpie"><img src="https://img.shields.io/badge/Magpie-Hooks-7C3AED" alt="Magpie 项目 Hook"></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/badge/Orca-Workers-0369A1" alt="Orca 智能体调度"></a>
  <a href="docs/HOST.md#selecting-a-check"><img src="https://img.shields.io/badge/Checks-11-0F766E" alt="11 类研究检查"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-D97706" alt="MIT 许可证"></a>
  <a href="https://github.com/ztxtech/aion/commits/Orca/"><img src="https://img.shields.io/github/last-commit/ztxtech/aion/Orca?color=475569" alt="Orca 最近提交"></a>
  <a href="https://github.com/ztxtech/aion/stargazers"><img src="https://img.shields.io/github/stars/ztxtech/aion?style=social" alt="GitHub 星标"></a>
</p>

**AION** 是面向 AI 智能体的时间序列研究框架。它帮助智能体从研究问题出发，设计实验、核对证据、复查结论。预测时能看到哪些数据？不同方法是否在同一批样本上评估？还有哪些解释没有排除？AION 把这些问题放到实验过程中逐项检查。

> **[AION 2.0](https://github.com/ztxtech/aion/releases/tag/v2.0.0)** · Magpie 统一管理项目 Hook，主智能体按需选择研究步骤，Orca 调度执行任务和独立审查的智能体。旧版 [OpenCode 插件](https://github.com/ztxtech/aion/tree/master) 保留在 `master` 分支。

## 不用安装，先试一次回测核对

24 小时和 96 小时的历史窗口，哪个更准？下面是一组合成数据，两次回测都对同一条序列预测下一小时，表中列出绝对误差。

| 预测起点（UTC） | 24h | 96h |
| --- | ---: | ---: |
| 1 月 2 日 00:00 | 10 | 历史不足 |
| 1 月 5 日 00:00 | 1 | 2 |
| 1 月 6 日 00:00 | 1 | 2 |

按各自的预测结果计算，96 小时窗口的平均绝对误差（MAE）更低，只有 2，24 小时窗口是 4。可它跳过了 1 月 2 日，恰好是短窗口误差最大的一次。只看双方都预测了的 5 日和 6 日，**24 小时窗口的 MAE 更低，为 1，96 小时窗口为 2**。

直接阅读[独立核对清单](https://github.com/ztxtech/aion/blob/Orca/skills/ztxtech-aion-forecast-audit/SKILL.md)，也可以把它安装为智能体技能。

```sh
npx skills add ztxtech/aion --skill ztxtech-aion-forecast-audit
```

把两份预测结果和测试时间表交给智能体，请它「用 AION 回测核对清单列出漏掉的预测，按预测步长报告覆盖率，再用双方都有预测的样本重算 MAE」。

## AION 如何开展研究

假设把输入窗口从 24 小时延长到 96 小时，回测误差下降了。长窗口可能用上了更有价值的历史信息，也可能只是在构造样本时，恰好跳过了最难预测的头几天。怎么区分这两种情况？

| 研究问题 | 智能体如何用 AION 验证 |
| --- | --- |
| 两次回测用的是同一批样本吗？ | 取共同的预测起点，核对缺失值掩码，固定指标和评分程序后重算。 |
| 还有哪些解释？ | 先并列检验几种假设（BFS），再深入验证最有希望的解释（DFS）。如果遇到反证，就回到上一个分支。 |
| 别人能复核结论吗？ | 把证据保存在项目记忆里，让两位审查者独立检查同一版本。两边的异议都带到下一轮。 |

先看 [AION 如何在 Orca 中调度智能体](https://ztxtech.github.io/aion/?lang=zh#orchestration)，再按[宿主指南派发一个只读任务](docs/HOST.md#run-one-worker-with-orca)，核对 AION 在 Magpie 注册了哪些 Hook，以及 `verified: true` 确认了什么。

---

## 快速开始

准备 **Node.js 20+**、npm 和 POSIX Shell。安装支持 `library project` 的 [Magpie](https://github.com/yetone/magpie) 和带命令行工具的 [Orca](https://github.com/stablyai/orca)。用 Orca 打开你的研究项目，在项目根目录执行以下命令。

**接入模型。** 如果智能体已经能正常调用模型，保留现有设置即可。希望用 Magpie 统一管理时，先在 **Providers → Add provider** 接入模型服务，再到 **Agents** 为各智能体选好模型，重新开启会话。AION 初始化不会改动模型配置。

### 1. 用 Magpie 注册项目 Hook

```sh
npx @ztxtech/aion init --dry-run
npx @ztxtech/aion init
```

第一条只预览，不写入项目。第二条将运行文件安装到 `.aion/runtime/`，在 `.aion/memory/` 建立项目记忆，并向 Magpie 注册四类 Hook。原有指令、技能、设置和研究记录都会保留。默认同时接入 Codex 和 Claude Code。只用其中一个时，给两条命令都加上 `--agents codex` 或 `--agents claude`。

打开 **Magpie → Library → Projects**，选中项目，查看 Hook 分配。若 `magpie` 在 `PATH` 中，也可以执行 `magpie library project hook list "$PWD" --json`。应当看到四个 `aion-…` 条目，分别列出接收事件的宿主。按相同参数再次初始化，预期返回 `added: []`。

<details>
<summary>找不到 Magpie，或注册后没有收到事件</summary>

用 `MAGPIE_BIN` 指定可执行文件。macOS 应用的默认路径是 `/Applications/magpie.app/Contents/MacOS/magpie`。设置后可直接运行 `"$MAGPIE_BIN" library project hook list "$PWD" --json`。Magpie 按宿主选择写入 `.codex/hooks.json` 和 `.claude/settings.local.json`。

`verified: true` 表示项目文件与 Magpie 导出结果一致。要确认事件实际触发，请在允许项目 Hook 的宿主里新开会话，查看 `SessionStart` 记录中是否有 `AION` 和当前模式。清空 npm 缓存不影响运行。Hook 使用绝对路径，移动项目或更换 Node 后请核对分配。遇到旧版 Hook 冲突时，先在 Magpie 处理旧条目。手动改过运行文件的，更新前另存改动。

</details>

### 2. 选择交互模式

用户、Agent 和 Harness 都可以在项目根目录执行相同的命令。

```sh
npx @ztxtech/aion config
npx @ztxtech/aion config mode interactive
npx @ztxtech/aion config mode autonomous
```

`interactive` 会在关键选择前询问。默认的 `autonomous` 在已有授权内自主推进。项目设置写入 `.aion/config.json`，继承该设置的会话从下一个事件起生效。单独发送“我回来了”或 `/aion interactive`，只把当前会话切到交互模式。发送“我要走了”或 `/aion auto` 切到自主模式。发送 `/aion default` 恢复跟随项目设置。

初始化后可以离线运行 `node .aion/runtime/bin/aion.mjs config mode`。如果希望直接使用 `aion config`，先确认没有同名命令，再运行 `npm install -g @ztxtech/aion`。单独使用 `npx` 不会修改全局命令。

## Orca 调度

### 3. 选择执行任务的智能体和模型

在 Orca 的主会话里，先确认当前工作区就是刚才初始化的项目，再查看这台机器上已安装的智能体和可选模型。第三条以 Pi 为例，使用其他智能体时将 `pi` 换成第二条返回的 ID。

```sh
orca worktree current --json
orca agent installed --environment local --worktree current --json
orca agent models --agent pi --environment local --worktree current --json
```

`aion init --agents` 选择**谁接收 Hook**。主智能体派发时再决定**谁执行任务**。例如，你可以在 Codex 里提出问题，让 Pi 独立复核。`agent` 取自 `result.agents[].id`，`model` 取自对应的 `result.models[].id`，`effort` 选该模型支持的 `efforts[].value`。如果模型由 Magpie 提供，保留目录返回的完整前缀。Linux 上把命令中的 `orca` 换成 `orca-ide`。如有需要，可用 `ORCA_CLI_COMMAND` 指定可执行文件路径。

### 4. 请主智能体派发一次独立复核

在同一项目中新开 Codex 或 Claude Code 会话。如果已有回测结果，可以直接这样说。

> 用 AION 比较 24 小时和 96 小时两个输入窗口。先列出两次回测共同的预测起点，再通过 Orca 派一个智能体独立复核数据切分和评分掩码。给我派发编号、缺失信息和证据文件。

Hook 会按需提示检查项，主智能体决定是否派发。手边没有数据集时，也可以按[完整示例](docs/HOST.md#run-one-worker-with-orca)启动一个只读任务，验证调度和结果回传。

| 步骤 | 宿主调用 `.aion/runtime/scripts/index.mjs` | 如何验收 |
| --- | --- | --- |
| 派发 | `dispatch(packet, { agent, model, effort })` | 保存 `dispatchId`，核对 `launch` 中的实际配置。 |
| 跟进 | `status(dispatchId)` | 等待 `executionSucceeded`。启动结果不明确时先查 Orca 历史，避免重复派发。 |
| 读报告 | `report(dispatchId)` | 查看 `status`、`remaining_gaps`，逐个打开 `evidence` 指向的文件。任务运行成功也可能只拿到部分结果。 |
| 双审 | `review(tsId, coldId)` | 对需要双审的任务，让两位审查者独立检查同一版本。只有 `allow-stop` 表示通过。 |

执行任务的智能体与主智能体共享当前工作区。派发回执保存在 `.aion/memory/<dispatchId>.json`，事件记录见 `.aion/trace.md`。

## 研究流程

### 项目 Hook

| 事件 | AION 的行为 |
| --- | --- |
| `SessionStart` | 补齐缺失的记忆文件，返回当前模式和[宿主指南](docs/HOST.md)的位置。 |
| `UserPromptSubmit` | 处理会话选择，补上漏掉的初始化。按任务最多提示两项研究检查，稳定编号可防止重放旧的模式选择。 |
| `PreToolUse` | 拦截宿主向 Hook 暴露且可识别的原生派发工具，统一通过 Orca 调度。 |
| `Stop` | 仅在当前自主会话绑定了已激活的探索任务时请求继续。遇到同分或连续停滞时提示补证，遵守中断、待决事项和轮次限制。 |

宿主按需加载 `.aion/runtime/scripts/index.mjs`，自行选择搜索和实验工具。模块记录同层比较（BFS）、深入验证（DFS）、回溯和证据。递归自我改进（RSI）需要两次独立试验均优于基线，才能建议采用，正式采用仍需授权。需要双审查的任务须由两位审查者核对同一版本，证据仍然有效且没有待处理事项，才能批准结束。

### 何时补充研究检查

例如，长窗口模型胜出，可能只是因为它少测了早期的难样本。对比长短窗口时，AION 会提醒宿主在共同预测起点上用同一评估器重算。固定起点的多步预测则建议改动不可见的未来真值，再看输出是否改变。普通问答无需加载这些细则。Hook 只给提示，不会因此启动模型、联网或派发任务。

```js
import { selectChecks, guide } from "./.aion/runtime/scripts/index.mjs";
const names = selectChecks("对比长窗和短窗基线的回测成绩");
const instructions = names.map(name => guide("checks", name));
```

宿主决定派发时，`dispatch` 根据任务目标和关注点选择检查，也可在任务包中指定 `checks: ["forecast"]` 或用 `checks: []` 关闭本次补充。`checkForecast` 可核验预测矩阵和复测结果。`explore` 可锁定指标、方向、样本和评估器，同分时等新证据。双审退回时，`handoff` 保留双方异议和来源。用法与边界见[宿主指南](docs/HOST.md)。

`init` 会回读 Magpie 导出内容和项目文件。Hook 实际触发取决于宿主权限和信任设置。隔离测试中，Claude Code 在模拟模型响应下触发了四个事件。Codex 对未信任的项目停用了 Hook，受信任状态下的触发仍待验证。识别重放消息需要同一会话内至少有一个稳定的 `turn_id`、`prompt_id` 或 `event_id`。

## 验证和参与

在源码仓库运行 `npm test`。安装 Magpie 后还可以运行 `npm run test:magpie`。[验收矩阵](.opencode/evals/regression-matrix.md#74-public-npm-release) 记录了 npm 回装结果，[宿主指南](docs/HOST.md) 列出了 11 类按需检查及使用方法。

遇到问题时，欢迎[提交反馈](https://github.com/ztxtech/aion/issues/new)，附上 AION 版本、最短复现步骤和预期结果。分享前请移除私有数据和凭据。如果 AION 对你的研究有帮助，欢迎点个 Star，让更多研究者找到它。

OpenCode 插件和 `aion-ts` 仍保留在 [master 分支](https://github.com/ztxtech/aion/tree/master)。npm 发布包对应的源码见 [v2.0.0 标签](https://github.com/ztxtech/aion/tree/v2.0.0)。

<details>
<summary>历史资料 · 原版 OpenCode 工作流、示例和命令行</summary>

## News

**2026-08-07 — AION 从厚重的固定流程转向自适应执行，并极致压缩初始上下文。**

**AION** 是一个时间序列 harness — 一个将任务规格、运行时执行与结果评估连接成一个稳定流程的显式控制层，面向下一代时间序列工作负载。

时间序列研究正在超越固定预测 benchmark，转向结合预测、上下文推理、工具使用和结构化决策支持的任务。AION 将这些任务形式化为*任务文件、工作空间与验证接口*的三元组，通过多 agent 调度与分层审查门禁来组织系统。

---

## ✨ AION 是什么？

现有的 benchmark 和 agent 系统各自只捕捉了向下一代时间序列任务转变的一部分：benchmark 通常过早简化任务，而单纯的 agent 不提供时间约束、证据纪律或可靠的停止标准。

AION 作为基于 [OpenCode](https://github.com/anomalyco/opencode) 的**时间序列 harness** 来填补这一空白。它通过专业化 agent — 需求分析、证据收集、实现、分层审查 — 来组织工作，并通过协议管理调度、回传、rebuttal 和停止/继续决策。

---

## ⏱️ 为什么是时间序列专用 harness？

通用 harness 在时间序列任务上经常失效，因为它们并没有为这种场景设计。AION 端到端地做了时序特化，避免以下痛点渗透到最终答案：

- **隐藏的时间泄露。** 来自未来窗口的 timestamp、跨 horizon 取值、label 泄露。AION 通过 **时间性奠基** —— 显式窗口契约与时间敏感的校验 —— 让预测结果严格尊重给定 horizon。
- **方法论感知不足。** 在尚未了解 benchmark、regime、样本量时就选定了模型。AION 通过 **知识引导的搜索**，让证据收集围绕真实的时间序列方法族、baseline 和 SOTA，而不是通用的网页结果。
- **停止不可靠。** 第一个看起来合理的答案就停，或者跑满固定轮数就停。AION 通过 **分层可靠性检查** —— critic 门禁和 pre-stop review —— 执行真正的停止纪律。
- **证据开放但结论不可信。** 自由形式的证据漂移到无支撑的断言。AION 保持证据绑定式输出，让每条结论都能追溯到磁盘上的真实来源。

这些机制共同保证 AION 在开放的时序证据下工作，同时维护输出的合法性和停止纪律。

---

## 🏗️ 架构

AION 通过专业化 agent、OpenCode 原生 skill、运行时协议、记忆文件、评测契约和 fail-closed CLI runner 来组织工作。主 agent 根据任务等级和模型能力自适应安排路径；`ts-critic` 和 `c-critic` 保留为审查骨干。

### 目录结构

```
.opencode/
├── agents/           # 6 个专业化 agent
│   ├── agent.md              # 主控 agent（mode: primary）
│   ├── requirements-analyst  # 任务 intake 与需求抽取
│   ├── information-collector # 外部证据与 SOTA 搜索
│   ├── coder.md              # 实现、实验与交付
│   ├── ts-critic.md          # 时间序列专家 + Pareto 治理
│   └── c-critic.md           # 最终最小上下文冷启动批判
├── skills/            # OpenCode 原生 skill，按需加载
│   ├── workspace-init/       # 运行时、记忆与 trace 初始化
│   ├── safety/               # 输入与动作安全检查
│   ├── search/               # 多轴外部证据收集
│   ├── planning/             # 计划与分支管理
│   ├── ts-core/              # 时间序列任务与验证规则
│   ├── experiment/           # benchmark-first 实验执行
│   ├── report/               # 证据约束的报告交付
│   └── pdf-intake/           # 只读 PDF 提取
├── rules/            # 核心规则
│   ├── core.md               # 内核：治理、任务分级、模型适配、记忆
│   └── opencode.md           # OpenCode 文档与仓库参考
├── protocols/        # 8 个运行时协议
│   ├── dispatch.md           # 子 agent 派单契约
│   ├── reportback.md         # 回传契约
│   ├── rebuttal.md           # Rebuttal 协议
│   ├── stop-go.md            # 停止/继续治理
│   ├── lifecycle.md          # Agent 生命周期管理
│   ├── memory-sync.md        # 记忆同步
│   ├── runtime-events.md     # 运行时事件追踪
│   └── compaction.md         # 上下文压缩协议
├── evals/            # 5 个评测契约
│   ├── suites.md             # 测试套件定义
│   ├── graders.md            # 评分器规格
│   ├── scorecards.md         # 计分卡模板
│   ├── regression-matrix.md  # 回归测试矩阵
│   └── release-gates.md      # 发布门禁
├── memory/
│   └── template/     # 13 个记忆模板
│       ├── initial-prompt.md  # 反漂移任务基线
│       ├── context-snapshot.md # 规范化压缩 artifact
│       ├── progress.md        # 任务进度追踪
│       ├── decisions.md       # 关键决策日志
│       ├── features.md        # 特征清单
│       ├── todo-map.md        # 前沿与 TODO 追踪
│       ├── completion-gate.md # 完成度检查表
│       ├── positive.md        # 正面发现池
│       ├── negative.md        # 负面发现池
│       ├── relation.md        # Agent 关系图
│       ├── memory.md          # 持久记忆
│       ├── dir.md             # 目录结构
│       └── evolution-log.md   # Skill gap 流水线
└── .gitignore
```

---

## 🚀 快速开始

这里介绍原版 OpenCode 启动方式。npm 包的用法请看[快速开始](#快速开始)。

### 0. 环境前提

AION 需要标准的 Linux/macOS 环境，并确保以下系统命令可用：

| 命令            | 用途                                 | 备注        |
| --------------- | ------------------------------------ | ----------- |
| `git`           | 克隆 .opencode、本地 checkpoint 历史 | 通常已预装  |
| `curl`          | 下载 AION、网页搜索回退              | 通常已预装  |
| `tar` / `unzip` | 解压归档文件                         | 通常已预装  |
| `python3`       | Python 工具链、校验器                | 建议 ≥ 3.10 |
| `bash`          | cli.sh 与技能脚本                    | ≥ 4.0       |

部分命令（如通过包管理器安装 `git`、`curl` 或 `unzip`）可能需要 **root/sudo** 权限。在最小化容器或 CI 镜像中，请先安装这些依赖：

```bash
# Debian / Ubuntu
sudo apt-get update && sudo apt-get install -y git curl unzip tar python3

# RHEL / CentOS / Fedora
sudo dnf install -y git curl unzip tar python3

# macOS（通常已预装；如未安装）
brew install git curl python3
```

### 1. 安装 OpenCode

```bash
# 一键安装（YOLO，V2）
curl -fsSL https://opencode.ai/v2/install | bash

# 包管理器安装
npm install -g @opencode/cli       # 或 bun/pnpm/yarn
brew install anomalyco/tap/opencode-v2 # macOS 和 Linux
paru -S opencode-beta              # Arch Linux（AUR）
```

### 2. 配置 OpenCode

```bash
opencode    # 启动 TUI，然后按提示选择 provider 并认证
```

支持 **Claude / OpenAI / Codex / Copilot / Gemini** 及任何兼容端点。

### 3. 将 AION 添加到你的项目

原版文件式工作流可以单独检出[历史源码](https://github.com/ztxtech/aion/tree/b0ca149347650e7064bf65c7a5b200268fc33744)。使用 OpenCode 插件请参照[插件安装说明](https://github.com/ztxtech/aion/tree/master#readme)。

### 4. 运行

```bash
# 交互式 TUI 模式
opencode

# 非交互式 run 模式
opencode run --agent agent "你的任务描述"

# 指定模型
opencode run --agent agent -m anthropic/claude-sonnet-4 "分析这个时间序列数据集"
```

### 5. Goal 模式（可选）

AION 在 `.opencode/opencode.json` 里预配了 [`@prevalentware/opencode-goal-plugin`](https://github.com/prevalentWare/opencode-goal-plugin)。插件提供 `/goal` 斜杠命令、持久化目标状态、空闲自动续跑和 goal 侧边栏指示器。

```
# 在 TUI 里启动一个 goal，让 AION 迭代 task.md
/goal 用 AION harness 完成 task.md 定义的任务
```

Agent 启动时检查 `get_goal`。有活动 goal 时，它会选最高价值的剩余动作、派发对应 subagent、更新记忆文件，然后自动续跑直到所有 critic 门通过并用证据关闭 goal。

### `run` / `tui` 与执行策略的关系

OpenCode 的 `run` 和 `tui` 描述的是界面形态，不等于 agent 是否应该频繁向用户提问。

- `run`
  这是非交互执行界面。对本模板而言，`run` 默认搭配 `autonomous`：agent 应先做本地探测，自己选择默认最优路径，并持续推进，而不是停下来询问常规环境或流程选择。
- `tui`
  这是交互式终端界面。对本模板而言，`tui` 可以搭配 `autonomous`，也可以在用户明确希望参与关键分叉时搭配 `interactive`。
- `tui + autonomous`
  用户在场、可以观察会话，但 agent 对常规默认动作仍应自己决策。处于 TUI 中，不代表 agent 应该把低风险默认项都抛回给用户。
- `tui + interactive`
  只在用户明确希望共同决策关键分叉时使用。即便如此，agent 也必须先做本地探测，只有在多个同样合理且会实质影响后续路径的候选方案仍然并存时，才向用户发起简洁确认。
- `run + interactive`
  本模板不把它视为默认支持组合。`run` 的目标是连续自动执行；如果流程需要在关键节点停下来等待用户选择，`tui` 更合适。

对 Python 环境，本模板的默认决策树是：

- 先判断任务是否真的需要 Python
- 若工作区根目录已存在 `.venv`，优先复用
- 否则服从更强的项目环境约束，例如 `pyproject.toml`、`.python-version`、`environment.yml`、`requirements*.txt`、`uv.lock`
- 若仍无更强约束，再创建工作区根目录 `.venv`

在 `autonomous` 下，只要这条决策树没有出现真实冲突，就直接按默认优先级执行，不先问用户解释器偏好。在 `interactive` 下，也必须先做同样的本地探测；只有当探测后仍存在多个同样合理、且会显著影响依赖或实现路径的候选环境时，才向用户发起一次简洁确认。

### 6. CLI 运行模式（进阶）

使用 `cli.sh` 进行自动化、自动续跑的实验运行：

```bash
# 基本运行
bash cli.sh

# 指定模型
bash cli.sh -m anthropic/claude-sonnet-4

# 开启 debug 日志
bash cli.sh --debug

# TUI 模式
bash cli.sh --mode tui

# 限制自动续跑轮数
bash cli.sh --max-continues 10
```

### 自动 / 交互场景下怎么写 Prompt

`cli.sh` 已经内置公开的 OpenCode run/TUI 入口。运行 `bash cli.sh` 即可启动当前 harness。

如果自己写提示词，应明确执行策略，并先读取原生 `.opencode/agents/agent.md` 入口，避免 agent 自己猜测。

- 对非交互、自动执行，先读取根目录任务文件和 `.opencode` 合约，并注明模式：

```text
请先读取根目录任务文件和 `.opencode` 合约。请按 `run + autonomous` 模式执行：常规流程不需要询问我，只有配置好的 critic 门禁批准后才停止。
```

- 对交互式 TUI 协作，明确说明你只想参与真实分叉：

```text
请先读取根目录任务文件和 `.opencode` 合约。请按 `tui + interactive` 模式执行：常规动作自行决定，只有重要分叉才询问我。
```

- 如果你想在 TUI 里看过程，但不希望它频繁问你，也可以直接写：

```text
请先读取根目录任务文件和 `.opencode` 合约。请按 `tui + autonomous` 模式执行：我希望观察过程，但不希望被常规流程打断。
```

对 Python 环境，一个更好的交互式提示词写法是要求 agent 先探测、后上交分叉，例如：

```text
如果任务需要 Python，请先检查工作区是否已有可用 .venv 或更强项目约束。只有当仍存在多个同样合理、且会显著影响依赖或实现路径的环境选择时，再来问我。
```

---

## 📦 示例

[`example/`](example/) 目录包含可直接运行的工作空间，用于在具体时序任务上演示 AION 的端到端能力。

> **⚠️ 临床免责声明 — `example/aion-medical-demo/` 仅为演示案例。** [`example/aion-medical-demo/`](example/aion-medical-demo/) 是 AION 在医疗风格问题上的一次自包含演示，外层 wrapper 仅为录制 AION 演示视频而存在。心电图数据虽来自真实的 PhysioNet PTB 数据库，但样本量极小（仅 3 名患者）；ICU 生命体征数据为合成数据。Agent 生成的模型、指标和报告仅供演示 —— **未经验证，不可用于任何临床决策**。详见 [`example/aion-medical-demo/README.md`](example/aion-medical-demo/README.md) 完整免责声明与录制说明。

### 医疗时序案例 — 心电图诊断与 ICU 败血症预测（演示）

[`example/aion-medical-demo/`](example/aion-medical-demo/) 在临床案例外层包裹了录制专用脚手架。目标是让 AION 的全部特性在一次运行中触发，专为 YouTube 视频 *"AION: A Time-Series AI Harness (Full Clinical Demo)"* 录制。

```bash
cd example/aion-medical-demo/medical
opencode
> introduce yourself by completing this task, AION
```

详见 [`example/aion-medical-demo/README.md`](example/aion-medical-demo/README.md) 获取 wrapper 用途、22 特性触发地图，以及"真实 AION 项目并不需要触发全部特性"的设计说明。

### 本地 Kaggle 风格预测竞赛

[`example/kaggle/`](example/kaggle/) 是 Kaggle **Store Sales - Time Series Forecasting** 比赛（Corporación Favorita）的本地复刻版本，为离线快速迭代而改造。轻量级的本地评估服务器模拟 Kaggle 的提交和评分 API —— agent 通过相同的 HTTP 接口下载数据、训练模型并提交预测，但可获得即时反馈且没有每日提交上限。详见 [`example/kaggle/README.md`](example/kaggle/README.md)。

---

## 🤝 Agent 角色

| Agent | 职责 |
|-------|------|
| **agent** | 主控 — 调度子 agent、执行审查门禁、驱动收口 |
| **requirements-analyst** | 读取任务与工作区材料，抽取目标、输入与约束 |
| **information-collector** | 补齐 SOTA、顶会顶刊、官方实现与领域知识 |
| **coder** | 实现、实验、交付与可视化 |
| **ts-critic** | 时间序列方法审查 + Pareto 继续/停止治理 — `c-critic` 之前的最高治理门 |
| **c-critic** | 最终最小上下文冷启动批判 — 系统最高治理权 |

### 治理顺序

在 blocker 判定、rebuttal 结论、路线回退、stop-go、completion-gate 与最终交付判定上：

```
c-critic > ts-critic > 主 agent > 其他子 agent
```

主 agent 负责**调度与执行组织**，但**不**拥有高于 critic 的关门权。

进一步地，这里的角色边界默认采用“能力互斥优先委派”而不是“主 agent 全都自己做一遍”：系统性需求重构优先交给 `requirements-analyst`，系统性外部检索与证据链建设优先交给 `information-collector`，真实代码 / 脚本 / 实验实现优先交给 `coder`，治理性批判与 stop-go 优先交给 `ts-critic` / `c-critic`。主 agent 只保留最小必要的路由级核对、集成性修改和无法安全拆分的极小动作。

---

## 📦 组件

每个组件只承担一个明确职责，并遵循 OpenCode 的原生发现规则：

| 组件 | 路径 | 职责 |
|------|------|------|
| **主 agent** | `agents/agent.md` | 任务分级、路径调度、上下文压缩与门禁执行 |
| **专业 agent** | `agents/*.md` | 需求分析、证据收集、编码、时间序列评审与最终批判 |
| **原生 skill** | `skills/<name>/SKILL.md` | 由 OpenCode `skill` 工具按需发现和加载的能力 |
| **运行时协议** | `protocols/*.md` | 调度、回传、rebuttal、压缩、记忆同步与停止/继续规则 |
| **记忆与 trace** | `memory/template/`、`trace.md` | 单次运行证据、快照、决策与可复用发现 |
| **评测契约** | `evals/*.md` | 测试套件、评分器、计分卡、回归和发布门禁 |
| **CLI 入口** | `cli.sh` | 以 run 或 TUI 模式启动 OpenCode，支持显式提示词和 session 导出 |

### 任务分级

主 agent 在调度前对每个任务进行分类：

| 级别 | 信号 | 流程 | 上下文 |
|------|------|------|--------|
| **L0** 简单 | 单文件编辑、格式修复、简单查询 | 直接执行 | 最小 |
| **L1** 轻量 | 明确任务、无需外部搜索 | 主 agent + ≤1 个专家 | 小 |
| **L2** 标准 | 多步骤、需要搜索/实验 | RA → IC → coder + critic 门禁 | 标准 |
| **L3** 完整 | 基准测试、正式报告、多分支 | 完整链 + 预停止门 | 完整 |

### 模型自适应执行

驱动模型可以选择更轻或更重的路径：强模型可以跳过不必要的计划深度，弱模型保留更完整的计划和 critic 覆盖；治理顺序和最终评审门禁不会被移除。

---

## 📋 协议清单（8 个）

协议约束执行 — 管理 agent 如何通信、升级和压缩上下文：

| 协议               | 用途                                                                         |
| ------------------ | ---------------------------------------------------------------------------- |
| **dispatch**       | 子 agent 派单，支持 `full_context` / `compacted_context` / `minimal_context` |
| **reportback**     | 结构化回传，含自我批判                                                       |
| **rebuttal**       | 路线挑战协议                                                                 |
| **stop-go**        | 停止/继续治理，含 critic 冲突解决                                            |
| **lifecycle**      | Agent 生命周期管理                                                           |
| **memory-sync**    | 跨 agent 记忆同步                                                            |
| **runtime-events** | 运行时事件追踪与 trace 更新                                                  |
| **compaction**     | 长期多 agent 会话的上下文压缩                                                |

---

## 🧠 记忆与 Trace

AION 维护两套互补的追踪系统：

- **`.opencode/trace.md`** — 单次任务执行 trace：关键决策、失败复盘和交付检查点
- **`.opencode/memory/`** — 跨任务持久记忆：正面/负面发现、agent 关系、决策、特征
- **`.opencode/memory/context-snapshot.md`** — 规范化压缩 artifact，由 `initial-prompt`、`progress`、`decisions`、`todo-map` 和活跃 blocker 提炼而成
- **本地 git** — 宿主项目根目录的细节级检查点历史（自动初始化，从不推送）

记忆和 git 各有分工：记忆负责抽象经验和判断，git 负责细节级变更历史和关键节点回放。

---

## 📡 CLI 参考

本节说明原版 `cli.sh`。`init` 和 `config` 的用法请看[快速开始](#快速开始)。

`cli.sh` 提供公开 CLI 入口，用于 OpenCode 的 run 或 TUI 执行，并支持可选的自动续跑：

```bash
bash cli.sh [OPTIONS]
```

### 选项

| 参数                  | 默认值       | 描述                                            |
| --------------------- | ------------ | ----------------------------------------------- |
| `--mode MODE`         | `run`        | 启动模式：`run` 或 `tui`                        |
| `-m, --model MODEL`   | （来自配置） | OpenCode 模型（如 `anthropic/claude-sonnet-4`） |
| `--max-continues N`   | `30`         | 最大自动续跑轮数；`0` 表示不限                  |
| `--continue-delay S`  | `2`          | 每次自动续跑间隔（秒）                          |
| `--bash-timeout-ms N` | `1200000`    | OpenCode bash 默认超时（毫秒）                  |
| `--no-auto-continue`  | （关闭）     | 禁用自动续跑                                    |
| `--debug`             | （关闭）     | 开启详细 debug 日志                             |
| `--export`            | （关闭）     | 运行结束后导出 session JSON                     |
| `-h, --help`          | —            | 显示帮助                                        |

### 示例

```bash
# 基本自主运行
bash cli.sh

# 指定模型与限制轮数
bash cli.sh -m openai/gpt-4.1 --max-continues 5

# Debug 模式并导出 session
bash cli.sh --debug --export

# 交互式 TUI
bash cli.sh --mode tui --no-auto-continue
```

---

## 🛡️ 核心约束

Harness 在整个系统中强制执行硬性边界：

- **禁止知识/数据泄露** — 未来信息、标签、隐藏集内容和私有数据绝不能泄露到特征、代码、日志或输出中
- **彻底的怀疑主义** — 单次成功或指标提升不是可靠的证据；必须主动排查泄露、伪相关、过拟合和未验证假设
- **治理层级** — 所有治理决策中 `c-critic > ts-critic > 主 agent > 其他`；主 agent 不能覆盖 critic blocker
- **能力互斥优先委派** — 只要现有角色已覆盖某类工作，主 agent 默认就应委派而不是自己亲做；若暂不并行或暂不委派，必须有明确且范围很小的理由
- **Benchmark-first** — 有排行榜或竞赛的任务必须维护并行分支：自主探索 + 高分方案逆向吸收
- **仅 Mermaid 图表** — 所有结构图必须使用 Mermaid；正式输出中禁止 ASCII/纯文字示意图
- **工作区清理** — 最终交付前必须清理空目录、临时文件和调试残留

---

## 🌍 生态

AION 是时间序列 harness 研究生态的一部分：

- 基于 [OpenCode](https://github.com/anomalyco/opencode) — 开源 AI 编码 agent

---

</details>

## 📝 引用

如果你在研究中使用 AION，请引用：

```bibtex
@misc{zhan2026aion,
      title={AION: Next-Generation Tasks and Practical Harness for Time Series},
      author={Tianxiang Zhan and Xiaobao Song and Tong Guan and Shirui Pan and Ming Jin},
      year={2026},
      eprint={2605.25045},
      archivePrefix={arXiv},
      url={https://arxiv.org/abs/2605.25045},
}
```

---

## 🤝 参与贡献

AION 是社区驱动的研究项目。我们欢迎以下方面的贡献：

| 领域      | 示例                                       |
| --------- | ------------------------------------------ |
| **Agent** | 新的专门化 agent 角色                      |
| **技能**  | 领域知识 `.md` 文件（金融、气候、医疗...） |
| **协议**  | 新的协调或治理模式                         |
| **规则**  | 领域特定约束集                             |
| **评测**  | Suite 定义、grader、scorecard              |
| **模板**  | 记忆模板、工作区脚手架                     |

---

## 📄 许可证

MIT — 详见 [LICENSE](LICENSE)。

---

<p align="center">
  <strong>AION</strong><br>
  <em>Next Generation Tasks and Practical Harness for Time Series</em>
</p>

<div align="center">
  <a href="https://star-history.com/#ztxtech/aion&Date">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=ztxtech/aion&type=Date&theme=dark" />
      <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=ztxtech/aion&type=Date" />
      <img alt="Star History Chart" src="https://api.star-history.com/svg?repos=ztxtech/aion&type=Date" style="border-radius: 15px; box-shadow: 0 0 30px rgba(124, 58, 237, 0.3);" />
    </picture>
  </a>
</div>

<p align="center">
  <em>感谢访问 AION!</em><br>
  <img src="https://visitor-badge.laobi.icu/badge?page_id=ztxtech.aion&style=for-the-badge&color=7C3AED" alt="Views">
</p>
