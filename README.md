<p align="center">
  <img src="docs/static/images/aion-banner.gif" alt="AION · A time series unfolding into a forecast" width="100%">
</p>

<h1 align="center">AION · Time-Series Research Harness</h1>

<p align="center">
  <strong>English</strong> &nbsp;·&nbsp; <a href="README.zh-CN.md">简体中文</a>
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Quick%20start-7C3AED?style=for-the-badge" alt="Quick start"></a>
  <a href="#orca-dispatch"><img src="https://img.shields.io/badge/Orca%20dispatch-0369A1?style=for-the-badge" alt="Orca dispatch"></a>
  <a href="https://ztxtech.github.io/aion/"><img src="https://img.shields.io/badge/Project%20page-0F766E?style=for-the-badge" alt="Project page"></a>
  <a href="https://arxiv.org/abs/2605.25045"><img src="https://img.shields.io/badge/arXiv-2605.25045-B31B1B?style=for-the-badge&amp;logo=arxiv&amp;logoColor=white" alt="arXiv 2605.25045"></a>
  <a href="https://www.npmjs.com/package/@ztxtech/aion"><img src="https://img.shields.io/npm/v/@ztxtech/aion?style=for-the-badge&amp;logo=npm&amp;logoColor=white&amp;color=CB3837" alt="npm version"></a>
</p>

<p align="center">
  <a href="package.json"><img src="https://img.shields.io/badge/Node.js-20%2B-417E38?logo=nodedotjs&amp;logoColor=white" alt="Node.js 20+"></a>
  <a href="https://github.com/yetone/magpie"><img src="https://img.shields.io/badge/Magpie-Hooks-7C3AED" alt="Magpie hooks"></a>
  <a href="https://github.com/stablyai/orca"><img src="https://img.shields.io/badge/Orca-Workers-0369A1" alt="Orca workers"></a>
  <a href="docs/HOST.md#selecting-a-check"><img src="https://img.shields.io/badge/Checks-11-0F766E" alt="11 research checks"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-D97706" alt="MIT license"></a>
  <a href="https://github.com/ztxtech/aion/commits/Orca/"><img src="https://img.shields.io/github/last-commit/ztxtech/aion/Orca?color=475569" alt="Last commit on Orca"></a>
  <a href="https://github.com/ztxtech/aion/stargazers"><img src="https://img.shields.io/github/stars/ztxtech/aion?style=social" alt="GitHub stars"></a>
  <a href="https://github.com/NipunaRanasinghe/awesome-ai-agents/blob/main/EMERGING.md"><img src="https://img.shields.io/badge/Emerging_in-Awesome_AI_Agents-0969da" alt="Emerging in Awesome AI Agents" /></a>
</p>

**AION** helps AI agents investigate time-series questions, run experiments and review the evidence behind a conclusion. What was observable at each forecast origin? Did the models see the same evaluation samples? Which hypotheses still need testing? AION brings these checks into the experiment.

> **[AION 2.0](https://github.com/ztxtech/aion/releases/tag/v2.0.0)** · Magpie manages project hooks. Your main agent selects the research steps. Orca runs the workers and independent reviewers. The [OpenCode plugin](https://github.com/ztxtech/aion/tree/master) remains on `master`.

## Try a forecast audit without setup

Which history window wins? These synthetic absolute errors are for the same series, one hour ahead.

| Forecast origin (UTC) | 24h | 96h |
| --- | ---: | ---: |
| Jan 2 00:00 | 10 | Insufficient history |
| Jan 5 00:00 | 1 | 2 |
| Jan 6 00:00 | 1 | 2 |

The 96h window has a lower mean absolute error (MAE), 2 versus 4. It skips Jan 2, when the 24h window made its largest error. On Jan 5 and 6, **the 24h window has the lower MAE, 1 versus 2**.

Read the [stand-alone audit checklist](https://github.com/ztxtech/aion/blob/Orca/skills/ztxtech-aion-forecast-audit/SKILL.md) or install it as an agent skill.

```sh
npx skills add ztxtech/aion --skill ztxtech-aion-forecast-audit
```

Give your agent both prediction files and the test schedule, then ask it to “use the AION forecast audit to list missing forecasts, report coverage by horizon and recompute MAE on shared forecasts.”

## How AION works

Suppose a model performs better with 96 hours of history than with 24. The longer window may simply drop the hardest early examples. AION helps your agent check this before it credits the model.

| Research question | What the agent can do with AION |
| --- | --- |
| Did the sample change? | Match forecast origins, masks and scoring code. Fix the metric and evaluator before comparing runs. |
| What else could explain the gain? | Test competing hypotheses side by side (BFS), investigate the most promising one (DFS) and backtrack on conflicting evidence. |
| Can another researcher verify it? | Save evidence in project memory. Ask two independent reviewers to check the same revision and carry both sets of objections forward. |

See [how AION coordinates workers in Orca](https://ztxtech.github.io/aion/#orchestration), then [run a read-only worker](docs/HOST.md#run-one-worker-with-orca) to check which Magpie hooks AION registers and what `verified: true` confirms.

---

## Quick start

Use **Node.js 20+**, npm and a POSIX shell. Install [Magpie](https://github.com/yetone/magpie) with `library project` support and [Orca](https://github.com/stablyai/orca) with its CLI. Open your research project in Orca. Run these commands from that project's root.

**Model access.** If your agents already have working models, keep those settings. To manage them in Magpie, connect a provider under **Providers → Add provider**, then choose each agent's model under **Agents** and start a new session. AION setup leaves model routing unchanged.

### 1. Register project hooks with Magpie

```sh
npx @ztxtech/aion init --dry-run
npx @ztxtech/aion init
```

The preview writes nothing to the project. The second command installs the runtime in `.aion/runtime/`, creates project memory in `.aion/memory/` and registers four hooks. It preserves existing instructions, skills, settings and research records. Add `--agents codex` or `--agents claude` to both commands to target one host. The default is both.

In **Magpie → Library → Projects**, select the project and check its hooks. From a terminal with `magpie` on `PATH`, run `magpie library project hook list "$PWD" --json`. Look for four `aion-…` entries assigned to the selected hosts. Repeating the same setup should return `added: []`.

<details>
<summary>Executable paths and registration checks</summary>

Set `MAGPIE_BIN` to the executable if needed. On macOS the app's default path is `/Applications/magpie.app/Contents/MacOS/magpie`. You can run `"$MAGPIE_BIN" library project hook list "$PWD" --json` directly. Magpie writes the selected entries to `.codex/hooks.json` and `.claude/settings.local.json`.

`verified: true` means the project files match the Magpie export. Start a fresh session where the host permits project hooks and look for `AION` and the active mode in `SessionStart`. Clearing the npm cache is safe. The hooks use absolute paths, so check assignments after moving the project or changing Node. Resolve stale assignments in Magpie and save local runtime edits before updating.

</details>

### 2. Choose the interaction mode

You, your agent and the host can use the same commands.

```sh
npx @ztxtech/aion config
npx @ztxtech/aion config mode interactive
npx @ztxtech/aion config mode autonomous
```

`interactive` asks before key choices. The default, `autonomous`, continues within existing permissions. A change in `.aion/config.json` applies on the next event to sessions that inherit it. Send “I'm back” or `/aion interactive` by itself to change just this session. “I'm leaving” or `/aion auto` sets a session to autonomous. `/aion default` resumes inheritance.

After setup you can run `node .aion/runtime/bin/aion.mjs config mode` offline. For a permanent `aion` command, use `npm install -g @ztxtech/aion` if the name is free, then run `aion config`. Using `npx` alone leaves your global commands unchanged.

## Orca dispatch

### 3. Choose a worker and model

Check that Orca's current worktree is the project you initialized. In the local coordinator session, list the installed agents and inspect one agent's model catalog. This example uses Pi. Replace `pi` with an installed ID if needed.

```sh
orca worktree current --json
orca agent installed --environment local --worktree current --json
orca agent models --agent pi --environment local --worktree current --json
```

`--agents` in `aion init` chooses **which hosts receive hooks**. At dispatch, the host separately chooses **which worker runs the task**. For example, a Codex session can ask Pi for a second opinion. Use `result.agents[].id`, a matching `result.models[].id` and one of that model's `efforts[].value` strings. Keep the provider prefix if Magpie supplies the model. On Linux use `orca-ide` in place of `orca`. Set `ORCA_CLI_COMMAND` to the executable path if needed.

### 4. Ask the host for an independent check

Start a new Codex or Claude Code session in the same project. For a project with backtest results, try this request.

> Use AION to compare the 24-hour and 96-hour windows. First list the forecast origins shared by both runs. Have an Orca worker independently check the split and scoring masks. Report the dispatch ID, any missing data and the evidence files.

The prompt hook can suggest a check. Your host decides whether to delegate. **[Run a complete example with one Orca worker](docs/HOST.md#run-one-worker-with-orca)** to test the integration without a dataset.

| Step | Host API in `.aion/runtime/scripts/index.mjs` | What to verify |
| --- | --- | --- |
| Launch | `dispatch(packet, { agent, model, effort })` | Save `dispatchId` and confirm the chosen settings in `launch`. |
| Follow | `status(dispatchId)` | Wait for `executionSucceeded`. If launch is uncertain, inspect Orca history before retrying. |
| Inspect | `report(dispatchId)` | Read `status`, `remaining_gaps` and the files in `evidence`. A worker can report partial results. |
| Review | `review(tsId, coldId)` | For a reviewed task, pair two distinct critics on the same revision. Only `allow-stop` approves it. |

The worker shares the current worktree. The dispatch receipt lives in `.aion/memory/<dispatchId>.json`. Follow the event history in `.aion/trace.md`.

## Research workflow

### Project hooks

| Event | Behavior |
| --- | --- |
| `SessionStart` | Repairs missing memory, reports the effective mode and points to the [host guide](docs/HOST.md). |
| `UserPromptSubmit` | Applies session choices, recovers missed startup, ignores replayed choices with stable IDs and suggests up to two relevant checks. |
| `PreToolUse` | Denies recognized native delegation tools exposed to the hook. Workers go through Orca. |
| `Stop` | Requests continuation only for an active exploration bound to this autonomous session. Flags ties or repeated stalls and respects interruptions, open decisions and round limits. |

The harness can import `.aion/runtime/scripts/index.mjs` on demand. Search and experiments use the host's tools. The module records comparisons across peers (BFS), deeper tests (DFS), backtracking and evidence. Recursive self-improvement (RSI) requires two independent improvements before recommending a change. Adoption requires separate authorization. For reviewed tasks, both independent critics must approve the same revision with current evidence and no outstanding work.

### Research checks on demand

A longer history might win simply because it excludes difficult early examples. When comparing windows, AION suggests scoring both on common forecast origins with one evaluator. For a fixed-origin forecast, it suggests changing hidden future targets and checking whether predictions change. Ordinary questions need no detailed guide. The hint itself makes no model calls, network requests or worker launches.

```js
import { selectChecks, guide } from "./.aion/runtime/scripts/index.mjs";
const names = selectChecks("Compare baselines with different history lengths");
const instructions = names.map(name => guide("checks", name));
```

When the host requests a worker, `dispatch` selects checks from its objective and focus. Supply `checks: ["forecast"]` to choose one explicitly or `checks: []` to omit them. `checkForecast` validates matrices and replays. `explore` can fix the metric, direction, sample and evaluator, then wait for evidence on ties. When reviews return objections, `handoff` preserves both sources. See the [host guide](docs/HOST.md) for examples and limits.

`init` checks Magpie's export and project files. Actual events depend on host permissions and trust. Claude Code emitted all four events in an isolated test with scripted model responses. An untrusted Codex project disabled hooks. Trusted activation there remains unverified. Replay protection requires a stable `turn_id`, `prompt_id` or `event_id` within a session.

## Verify and contribute

Run `npm test` from the repository root and `npm run test:magpie` with Magpie installed. The [regression matrix](.opencode/evals/regression-matrix.md#74-public-npm-release) covers the public npm package. The [host guide](docs/HOST.md) explains the 11 checks and how to choose them.

[Report an issue](https://github.com/ztxtech/aion/issues/new) with the AION version, the smallest steps that reproduce it and the result you expected. Remove private data and credentials before sharing. If AION helps your research, a GitHub star helps others find it.

The OpenCode plugin and `aion-ts` remain on [master](https://github.com/ztxtech/aion/tree/master). For the exact source of the npm release, see [v2.0.0](https://github.com/ztxtech/aion/tree/v2.0.0).

<details>
<summary>Historical reference · Original OpenCode workflow, examples and CLI</summary>

## News

**2026-08-07 — AION moves from a heavyweight fixed workflow to adaptive execution with aggressively compressed context.**

**AION** is a time-series harness — an explicit control layer that connects task specification, runtime execution, and result assessment into one stable process for next-generation time-series workloads.

Time-series research is moving beyond fixed forecasting benchmarks toward tasks that combine prediction, contextual reasoning, tool use, and structured decision support. AION formalizes these as triples of _task file, workspace, and validation interface_, organizing the system around multi-agent dispatch with layered review gates.

---

## ✨ What is AION?

Existing benchmarks and agent-centered systems each capture only part of the shift toward next-generation time-series tasks: benchmarks usually simplify the task too early, while agents alone do not provide temporal contracts, evidence discipline, or reliable stopping criteria.

AION addresses this gap as a **time-series harness** built on [OpenCode](https://github.com/anomalyco/opencode). It structures work through specialized agents — requirement analysis, evidence collection, implementation, and layered review — with protocols that govern dispatch, report-back, rebuttal, and stop-go decisions.

---

## ⏱️ Why a Time-Series Harness?

Most general-purpose harnesses break down on time-series work because they were not designed for it. AION is specialized end-to-end so that the failure modes below do not slip into the final answer.

- **Hidden temporal leakage.** Future timestamps, horizon crossings, or label leakage from later windows. AION uses **temporal grounding** — explicit window contracts and time-aware validation — to keep a forecast honest with respect to the horizon.
- **Weak method awareness.** Picking a model before knowing the benchmark, regime, or sample size. AION uses **knowledge-grounded search** so evidence collection is organized around actual time-series method families, baselines, and SOTA instead of generic web results.
- **Unreliable stopping.** Stopping at the first plausible answer or after a fixed round count. AION uses **layered reliability checks** — critic gates and pre-stop review — to enforce a real stop discipline.
- **Open-ended evidence without legality.** Free-form evidence that drifts into unsupported claims. AION keeps evidence-bound outputs so each conclusion traces to a real source on disk.

Together these let AION work with open-ended time-series evidence while preserving output legality and stop discipline.

---

## 🏗️ Architecture

AION organizes work through named agents, native OpenCode skills, runtime protocols, memory files, evaluation contracts, and a fail-closed CLI runner. The main agent adapts the route to task level and model capability; `ts-critic` and `c-critic` remain the review backbone.

### Directory Structure

```
.opencode/
├── agents/           # 6 specialized agents
│   ├── agent.md              # Main orchestrator (mode: primary)
│   ├── requirements-analyst  # Task intake & requirement extraction
│   ├── information-collector # External evidence & SOTA search
│   ├── coder.md              # Implementation, experiments & delivery
│   ├── ts-critic.md          # Time-series expert + Pareto governance
│   └── c-critic.md           # Final minimal-context cold-start critic
├── skills/            # Native OpenCode skills, loaded on demand
│   ├── workspace-init/       # Runtime bootstrap, memory, and trace
│   ├── safety/               # Input and action safety checks
│   ├── search/               # Multi-axis external evidence collection
│   ├── planning/             # Planning and branch management
│   ├── ts-core/              # Time-series task and validation rules
│   ├── experiment/           # Benchmark-first experiment execution
│   ├── report/               # Evidence-bound report delivery
│   └── pdf-intake/           # Read-only PDF extraction
├── rules/            # Kernel rules
│   ├── core.md               # Kernel: governance, task levels, model profile, memory
│   └── opencode.md           # OpenCode docs & repo reference
├── protocols/        # 8 runtime protocols
│   ├── dispatch.md           # Subagent dispatch contract
│   ├── reportback.md         # Report-back contract
│   ├── rebuttal.md           # Rebuttal protocol
│   ├── stop-go.md            # Stop/go governance
│   ├── lifecycle.md          # Agent lifecycle management
│   ├── memory-sync.md        # Memory synchronization
│   ├── runtime-events.md     # Runtime event tracking
│   └── compaction.md         # Context compaction protocol
├── evals/            # 5 evaluation contracts
│   ├── suites.md             # Test suite definitions
│   ├── graders.md            # Grader specifications
│   ├── scorecards.md         # Scorecard templates
│   ├── regression-matrix.md  # Regression test matrix
│   └── release-gates.md      # Release gate criteria
├── memory/
│   └── template/     # 13 memory templates
│       ├── initial-prompt.md  # Anti-drift task baseline
│       ├── context-snapshot.md # Canonical compaction artifact
│       ├── progress.md        # Task progress tracking
│       ├── decisions.md       # Key decision log
│       ├── features.md        # Feature inventory
│       ├── todo-map.md        # Frontier & TODO tracking
│       ├── completion-gate.md # Completion checklist
│       ├── positive.md        # Positive findings pool
│       ├── negative.md        # Negative findings pool
│       ├── relation.md        # Agent relationship graph
│       ├── memory.md          # Persistent memory
│       ├── dir.md             # Directory structure
│       └── evolution-log.md   # Skill gap pipeline
└── .gitignore
```

---

## 🚀 Quick Start

These steps use the original OpenCode launcher. For the npm package, see [Quick start](#quick-start).

### 0. Prerequisites

AION requires a standard Linux/macOS environment with these system commands available:

| Command         | Used by                                   | Notes                 |
| --------------- | ----------------------------------------- | --------------------- |
| `git`           | Clone .opencode, local checkpoint history | Usually pre-installed |
| `curl`          | Download AION, web search fallback        | Usually pre-installed |
| `tar` / `unzip` | Extract archives                          | Usually pre-installed |
| `python3`       | Python toolchain, validators              | ≥ 3.10 recommended    |
| `bash`          | cli.sh and skill scripts                  | ≥ 4.0                 |

Some commands (e.g. installing `git`, `curl`, or `unzip` via package manager) may require **root/sudo** access. On minimal containers or CI images, install them before proceeding:

```bash
# Debian / Ubuntu
sudo apt-get update && sudo apt-get install -y git curl unzip tar python3

# RHEL / CentOS / Fedora
sudo dnf install -y git curl unzip tar python3

# macOS (usually pre-installed; if not)
brew install git curl python3
```

### 1. Install OpenCode

```bash
# YOLO (V2)
curl -fsSL https://opencode.ai/v2/install | bash

# Package managers
npm install -g @opencode/cli       # or bun/pnpm/yarn
brew install anomalyco/tap/opencode-v2 # macOS and Linux
paru -S opencode-beta              # Arch Linux (AUR)
```

### 2. Configure OpenCode

```bash
opencode    # launch the TUI, then pick a provider and authenticate when prompted
```

Supports **Claude / OpenAI / Codex / Copilot / Gemini** and any compatible endpoint.

### 3. Add AION to Your Project

For the original file-based workflow, use a separate copy of the [historical source](https://github.com/ztxtech/aion/tree/b0ca149347650e7064bf65c7a5b200268fc33744). For the OpenCode plugin, follow the [plugin installation guide](https://github.com/ztxtech/aion/tree/master#readme).

### 4. Run

```bash
# Interactive TUI mode
opencode

# Non-interactive run mode
opencode run --agent agent "Your task description here"

# With a specific model
opencode run --agent agent -m anthropic/claude-sonnet-4 "Analyze this time-series dataset"
```

### 5. Goal Mode (Optional)

AION ships with [`@prevalentware/opencode-goal-plugin`](https://github.com/prevalentWare/opencode-goal-plugin) preconfigured in `.opencode/opencode.json`. The plugin adds a `/goal` slash command, persistent goal state, auto-continue on idle, and a goal sidebar indicator.

```bash
# In TUI, start a goal that iterates task.md using the AION harness
/goal Complete the task defined in task.md using the AION harness
```

The agent checks `get_goal` at startup. When a goal is active, it picks the highest-value remaining action, dispatches the matching subagent, updates memory files, and auto-continues until all critic gates pass and the goal is closed with evidence.

### Run Modes vs Execution Strategies

OpenCode's `run` and `tui` describe the interface shape, not the same thing as how much the agent should ask the user.

- `run`
  This is the non-interactive execution surface. In this template, `run` is paired with `autonomous` by default: the agent should detect local context, pick the default best path, and keep going without pausing for routine environment or workflow choices.
- `tui`
  This is the interactive terminal interface. In this template, `tui` may still run in `autonomous`, or it may run in `interactive` when the user explicitly wants to participate in key forks.
- `tui + autonomous`
  The user is present and can observe the session, but the agent still defaults to making routine decisions on its own. Being inside TUI does not mean the agent should start asking about every low-risk default.
- `tui + interactive`
  Use this only when the user explicitly wants to co-decide important forks. Even then, the agent should still perform local detection first, and only ask when multiple equally reasonable options remain and those options would materially change the later path.
- `run + interactive`
  This template does not treat this as a supported default combination. `run` is intended to keep moving autonomously; if the workflow should pause for key user choices, `tui` is the better fit.

For Python environments, the default decision tree is:

- decide whether Python is actually needed
- reuse an existing workspace-root `.venv` if one already exists
- otherwise follow stronger project constraints such as `pyproject.toml`, `.python-version`, `environment.yml`, `requirements*.txt`, or `uv.lock`
- only then create a workspace-root `.venv`

In `autonomous`, the agent should follow that tree directly unless there is a real conflict. In `interactive`, the agent should still do the same local detection first, and only ask the user when multiple equally reasonable environment choices remain and those choices materially affect dependencies or implementation.

### 6. CLI Run Mode (Advanced)

Use `cli.sh` for automated, auto-continuing experiment runs:

```bash
# Basic run
bash cli.sh

# With custom model
bash cli.sh -m anthropic/claude-sonnet-4

# With debug logging
bash cli.sh --debug

# TUI mode instead of run mode
bash cli.sh --mode tui

# Limit auto-continue rounds
bash cli.sh --max-continues 10
```

### Prompting For Autonomous vs Interactive Use

The native OpenCode entry point is `.opencode/agents/agent.md`; load skills through OpenCode's `skill` tool and run the current CLI runner with `opencode run --agent agent`.

If you write your own prompt instead of using the default `cli.sh` prompt, make the intended execution strategy explicit and refer to the native `.opencode/agents/agent.md` entry point:

- For non-interactive autonomous execution, read the root task files and `.opencode` contract first and declare the mode:

```text
Read the root task files and the `.opencode` contract first. Treat this run as `run + autonomous`: keep routine decisions human-free and stop only after the configured critic gates approve.
```

- For interactive TUI collaboration, say that the user wants to participate only in real forks:

```text
Read the root task files and the `.opencode` contract first. Run this in `tui + interactive` mode: keep routine decisions autonomous and ask only at material forks.
```

- For interactive TUI with minimal interruption, make that explicit too:

```text
Read the root task files and the `.opencode` contract first. Run this in `tui + autonomous` mode: I want to observe the session without routine workflow questions.
```

For Python environments, a good interactive prompt should ask the agent to detect first and only escalate real ambiguity, for example:

```text
If Python is needed, first check whether the workspace already has a usable .venv or stronger project constraints. Only ask me if multiple environment choices remain and those choices would materially affect dependencies or implementation.
```

---

## 📦 Examples

The [`example/`](example/) directory contains ready-to-run workspaces that demonstrate AION end-to-end on concrete time-series tasks.

> **⚠️ Clinical disclaimer — `example/aion-medical-demo/` is a DEMONSTRATION only.** The case under [`example/aion-medical-demo/`](example/aion-medical-demo/) is a self-contained demo of the AION harness on a clinical-style problem, plus a wrapper that exists only to record the AION demo video. The ECG data is real but tiny (3 patients from PhysioNet PTB); the ICU vitals are synthetic. Models, metrics, and reports produced by the agent are demo artefacts — they are **not validated for clinical use** and must not inform any real medical decision. See [`example/aion-medical-demo/README.md`](example/aion-medical-demo/README.md) for the full disclaimer and recording instructions.

### Medical Time-Series Case — ECG Diagnosis & ICU Sepsis Onset (Demo)

[`example/aion-medical-demo/`](example/aion-medical-demo/) wraps a clinical case in a recording-specific scaffold. The goal is to make every AION harness feature fire in a single run, for the YouTube recording titled *"AION: A Time-Series AI Harness (Full Clinical Demo)"*.

```bash
cd example/aion-medical-demo/medical
opencode
> introduce yourself by completing this task, AION
```

See [`example/aion-medical-demo/README.md`](example/aion-medical-demo/README.md) for the wrapper purpose, the 22-feature trigger map, and the design notes on why a real AION project does not need to trigger every feature.

### Local Kaggle-Like Forecasting Competition

[`example/kaggle/`](example/kaggle/) is a local replica of the Kaggle **Store Sales - Time Series Forecasting** competition (Corporación Favorita), adapted for fast offline iteration. A lightweight local evaluation server mimics the Kaggle submission and scoring API — the agent downloads data, trains models, and submits predictions through the same HTTP interface, but gets instant feedback with no daily submission cap. See [`example/kaggle/README.md`](example/kaggle/README.md) for details.

---

## 🤝 Agent Roles

| Agent | Role |
|-------|------|
| **agent** | Main orchestrator — dispatches subagents, enforces review gates, drives to close |
| **requirements-analyst** | Reads tasks & workspace materials, extracts goals, inputs & constraints |
| **information-collector** | Supplements SOTA, top-venue papers, official implementations & domain knowledge |
| **coder** | Implementation, experiments, delivery & visualization |
| **ts-critic** | Time-series method review + Pareto stop/governance — highest governance gate before `c-critic` |
| **c-critic** | Final minimal-context cold-start critique — ultimate governance authority |

### Governance Order

In blocker judgment, rebuttal verdicts, route rollback, stop-go, completion-gate, and final-delivery decisions:

```
c-critic > ts-critic > main agent > other subagents
```

The main agent owns **dispatch and execution**, but does **not** own a closeout authority above the critics.

More specifically, role boundaries default to `delegate to the role that already covers the work` rather than `let the main agent do everything once`: systematic requirement reframing should go first to `requirements-analyst`, systematic external search and evidence-chain building should go first to `information-collector`, real code / script / experiment implementation should go first to `coder`, and governance critique plus stop-go should go first to `ts-critic` / `c-critic`. The main agent should keep only the smallest routing checks, integration edits, and tiny actions that cannot be split safely.

---

## 📦 Components

Each component has one concrete responsibility and follows OpenCode's native discovery rules:

| Component | Path | Responsibility |
|--------|-------------|-------------|
| **Main agent** | `agents/agent.md` | Classifies task level, routes work, compacts context, and enforces gates |
| **Specialist agents** | `agents/*.md` | Requirements, evidence collection, coding, time-series review, and final critique |
| **Native skills** | `skills/<name>/SKILL.md` | On-demand capabilities discovered by OpenCode's `skill` tool |
| **Runtime protocols** | `protocols/*.md` | Dispatch, reportback, rebuttal, compaction, memory sync, and stop/go rules |
| **Memory and trace** | `memory/template/`, `trace.md` | Per-run evidence, snapshots, decisions, and reusable findings |
| **Evaluation contracts** | `evals/*.md` | Test suites, graders, scorecards, regression, and release gates |
| **CLI entry point** | `cli.sh` | Launches OpenCode in run or TUI mode with an explicit prompt and optional session export |

### Task Level Classification

The main agent classifies every task before dispatch:

| Level | Signal | Flow | Context |
|-------|--------|------|---------|
| **L0** trivial | Single-file edit, format fix, simple query | Direct execution | Minimal |
| **L1** light | Clear task, no external search | Main agent + ≤1 specialist | Small |
| **L2** standard | Multi-step, needs search/experiment | RA → IC → coder + critic gates | Standard |
| **L3** full | Benchmark, formal report, multi-branch | Full chain + pre-stop gate | Full |

### Model-Adaptive Execution

The driving model can select a lighter or heavier route: stronger models may skip unnecessary planning depth while weaker models retain fuller planning and critic coverage; governance order and final review gates are never removed.

---

## 📋 Protocols (8)

Protocols constrain execution — governing how agents communicate, escalate, and compact context:

| Protocol           | Purpose                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| **dispatch**       | Subagent dispatch with context mode (`full_context` / `compacted_context` / `minimal_context`) |
| **reportback**     | Structured report-back from subagents with self-critique                                       |
| **rebuttal**       | Rebuttal protocol for route challenges                                                         |
| **stop-go**        | Stop/go governance with critic conflict resolution                                             |
| **lifecycle**      | Agent lifecycle management                                                                     |
| **memory-sync**    | Memory synchronization across agents                                                           |
| **runtime-events** | Runtime event tracking and trace updates                                                       |
| **compaction**     | Context compaction for long-running multi-agent sessions                                       |

---

## 🧠 Memory & Trace

AION maintains two complementary tracking systems:

- **`.opencode/trace.md`** — Per-task execution trace: key decisions, failure reviews, and delivery checkpoints
- **`.opencode/memory/`** — Cross-task persistent memory: positive/negative findings, agent relationships, decisions, features
- **`.opencode/memory/context-snapshot.md`** — Canonical compaction artifact derived from `initial-prompt`, `progress`, `decisions`, `todo-map`, and active blockers
- **Local git** — Detail-level checkpoint history at the host project root (auto-initialized, never pushes)

Memory and git serve different purposes: memory handles abstract experience and judgments; git handles detail-level changes and key-node replay.

---

## 📡 CLI Reference

This section covers the original `cli.sh`. See [Quick start](#quick-start) for `init` and `config`.

`cli.sh` provides the public CLI entry point for OpenCode run or TUI execution with optional auto-continue.

```bash
bash cli.sh [OPTIONS]
```

### Options

| Flag                  | Default       | Description                                       |
| --------------------- | ------------- | ------------------------------------------------- |
| `--mode MODE`         | `run`         | Launch mode: `run` or `tui`                       |
| `-m, --model MODEL`   | (from config) | OpenCode model (e.g. `anthropic/claude-sonnet-4`) |
| `--max-continues N`   | `30`          | Max auto-continue rounds; `0` for unlimited       |
| `--continue-delay S`  | `2`           | Seconds between auto-continue rounds              |
| `--bash-timeout-ms N` | `1200000`     | OpenCode bash default timeout (ms)                |
| `--no-auto-continue`  | (off)         | Disable auto-continue after each round            |
| `--debug`             | (off)         | Enable verbose debug logging                      |
| `--export`            | (off)         | Export session JSON on completion                 |
| `-h, --help`          | —             | Show help                                         |

### Examples

```bash
# Basic autonomous run
bash cli.sh

# Specific model with limited rounds
bash cli.sh -m openai/gpt-4.1 --max-continues 5

# Debug mode with session export
bash cli.sh --debug --export

# Interactive TUI
bash cli.sh --mode tui --no-auto-continue
```

---

## 🛡️ Key Constraints

The harness enforces hard boundaries across the system:

- **No knowledge/data leakage** — Future information, labels, hidden-set content, and private data must never leak into features, code, logs, or outputs
- **Ruthless skepticism** — A single success or metric gain is not proof of reliability; active investigation of leakage, spurious correlation, overfitting, and unverified assumptions is mandatory
- **Governance hierarchy** — `c-critic > ts-critic > main agent > others` in all governance decisions; main agent cannot override critic blockers
- **Mutually exclusive delegation first** — As long as an existing role already covers a class of work, the main agent should delegate it by default instead of doing it directly; if work is not delegated or not parallelized, the reason should stay explicit and narrow
- **Benchmark-first** — Tasks with leaderboards or competitions must maintain parallel branches: self-exploration + top-solution reverse-engineering
- **Mermaid-only diagrams** — All structural diagrams must use Mermaid; ASCII/plain-text diagrams are forbidden in formal outputs
- **Workspace cleanup** — Empty directories, temp files, and debug residue must be cleaned before final delivery

---

## 🌍 Ecosystem

AION is part of the time-series harness research ecosystem:

- Built on [OpenCode](https://github.com/anomalyco/opencode) — open-source AI coding agent

---

</details>

## 📝 Citation

If you use AION in your research, please cite:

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

## 🤝 Contributing

AION is a community-driven research project. We welcome contributions in:

| Area          | Examples                                                       |
| ------------- | -------------------------------------------------------------- |
| **Agents**    | New specialized agent roles                                    |
| **Skills**    | Domain knowledge `.md` files (finance, climate, healthcare...) |
| **Protocols** | New coordination or governance patterns                        |
| **Rules**     | Domain-specific constraint sets                                |
| **Evals**     | Suite definitions, graders, scorecards                         |
| **Templates** | Memory templates, workspace scaffolds                          |

---

## 📄 License

MIT — see [LICENSE](LICENSE).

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
  <em>Thanks for visiting AION!</em><br>
  <img src="https://visitor-badge.laobi.icu/badge?page_id=ztxtech.aion&style=for-the-badge&color=7C3AED" alt="Views">
</p>
