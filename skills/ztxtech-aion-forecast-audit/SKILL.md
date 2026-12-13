---
name: "ztxtech-aion-forecast-audit"
license: MIT
description: "Audit forecast backtests when changing the history window may change which examples get scored. Compare matched errors and report coverage."
---

# Did more history help on the same forecasts?

Use this checklist by hand or with an agent. No AION setup or additional software is required.

1. **Fix the evaluation set.** Ask for the planned forecast origins, test split, target observations and each run’s predictions. If you have only aggregate scores, request row-level data before ranking runs. Freeze the schedule and target mask before inspecting errors.
2. **Check availability.** At each origin, verify that training labels, features, revisions and preprocessing used only information available then. Flag late inputs and rerun affected forecasts. Record insufficient history as missing coverage. Never shift an origin to fill a window.
3. **Pair one to one.** Within each run, key rows by series, target variable, origin in UTC, horizon and target timestamp. Check that the timestamp agrees with the horizon. List off-schedule keys separately and exclude them from all scores and coverage. Resolve duplicates and conflicting target values, versions or units before scoring. Count missing or nonfinite predictions, missing truth and masked rows separately. Show keys unique to each run and missing from both. If the valid intersection is empty, report no comparison.
4. **Rescore.** Use the same evaluator, units, mask, aggregation and prespecified weights for both runs. For mean absolute error (MAE), divide the sum of weighted absolute errors by the sum of weights on the same keys. Require finite, nonnegative weights and positive total weight for each reported group. Mark groups with no valid comparison explicitly. Report both paired MAEs and their difference by horizon alongside each run’s own-sample MAE.
5. **Report coverage.** Give valid counts for each run and their intersection over the same eligible schedule. Describe which cases disappeared. Paired scores apply only to shared cases. For deployment, score the full schedule with the actual fallback or failure cost. If that policy is unknown, leave deployment performance open.

## Synthetic check

One hourly series, one-hour horizon, equal weights. History begins January 1 at 00:00 UTC. Each cell gives absolute error.

| Origin (UTC) | 24h history | 96h history |
| --- | ---: | ---: |
| Jan 2 00:00 | 10 | Missing history |
| Jan 5 00:00 | 1 | 2 |
| Jan 6 00:00 | 1 | 2 |

Own-sample MAE favors 96h (2 on 2/3 versus 4 on 3/3). On the two shared origins, 24h wins (1 versus 2). The 96h run skipped the hardest case for 24h. Its paired MAE is higher by 1.
