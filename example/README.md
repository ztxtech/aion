# Example

## Replay a forecast

Run `node example/forecast-replay.mjs` from the repository root with Node.js 20 or later. The example calls the real `checkForecast` function. It needs no packages, account, model or project setup.

Both forecasts start from `[18, 20, 22]` and predict two more steps at once. Initially, tomorrow's hidden observation matches the prediction of 24. Both paths predict 26 for the second step, so their scores cannot expose the mistake. Change the hidden observation to 25. Only the path that reads it changes its prediction to 27.

For your own model, keep the origin, inputs and randomness fixed. Investigate any difference. At a rolling origin, a newly observed value can legitimately affect the next forecast. [Try it in the browser](https://ztxtech.github.io/aion/#replay) or inspect the [validator](../scripts/forecast.mjs).

## Research workspaces

This directory contains ready-to-run example workspaces that demonstrate how AION operates on concrete time-series tasks.

Each example is a self-contained scenario with its own task specification, data, and (where applicable) evaluation infrastructure. You can point AION at any example workspace and run it end-to-end.

> **Looking for the AION recording demo?** The clinical case used to record the AION demo video lives in [`aion-medical-demo/`](./aion-medical-demo/) right here in `example/` — see its `README.md` for the wrapper purpose, then [`aion-medical-demo/medical/case.md`](./aion-medical-demo/medical/case.md) for the task itself. That directory is a **recording project**: its goal is to make every AION harness feature fire in a single run.

## Contents

| Directory | Description |
|-----------|-------------|
| [`aion-medical-demo/`](./aion-medical-demo/) | **AION recording demo (wrapper).** Saturated clinical case that triggers every AION harness feature in one run, used to record the AION demo video. **Not for clinical use.** |
| [`kaggle/`](./kaggle/) | Local Kaggle-like forecasting competition — a holdout slice of the Kaggle "Store Sales - Time Series Forecasting" competition, served through a local evaluation API with leaderboard and submission tracking |

## How to Use

1. Pick an example workspace (e.g. `example/kaggle/workspace/`).
2. If the example has a server component, start it first (see the example's own README).
3. Point AION at the workspace's `task.md` and run.

Each example README describes the original task, what was adapted, and how to start the local environment.
