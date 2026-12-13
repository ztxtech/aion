# AION for the host

Work from the project root. The host chooses how to solve the task. Use only the parts that apply. A mode change never grants permission.

Use `node .aion/runtime/bin/aion.mjs config` to read the project mode. Append `mode interactive` or `mode autonomous` to change it when requested. A host with the npm command installed can use `aion config` with the same arguments. The next event supplies the effective mode. An explicit chat choice takes precedence for that session until `/aion default`. Mode changes leave tool permissions unchanged.

For research, import the project module only when needed. Its synchronous functions return data. Invalid requests throw, except that `checkForecast` returns validation issues. Read only the relevant guide.

```js
import * as aion from "./.aion/runtime/scripts/index.mjs";
const planning = aion.guide("skills", "planning");
```

- Start with the original task, constraints and evidence. Record them in `.aion/memory/initial-prompt.md`. `listGuides()` lists the available roles, rules, protocols and skills. Use `guide("agents", "agent")` for multi-stage coordination.
- Use `guide("skills", "search")` to look for competing explanations, related entities and falsifiable predictions. The host chooses search tools, hypotheses and experiments. `explore()` reads the current state. `explore(event)` records a step. Compare peers before deepening a branch, and backtrack on contradictory evidence.
- Start an exploration with `{action:"start", task_id, observation, branches, session}`. Use the session hash from the startup event for session-specific checks. Each of at least three branches needs `branch_id`, `hypothesis` and `prediction`. Report `result` with `task_id`, `branch_id`, `status` (`supported` or `refuted`), `evidence` and optional numeric `score`. Use `expand` on the leader with a new observation and at least two new branches. Inspect `next` for the next eligible action.
- Use `close` only to preserve unfinished exploration after an external goal closes. While active, record one `report` with `strategy`, `evidence` and the current `round`. Optional numeric `value` requires `direction` of `minimize` or `maximize`. Reusing evidence cannot improve a metric. Use `advance` with the current round. For a bound autonomous session, later distinct `Stop` events with stable `turn_id` strings can also advance a notified round. Check `explore()` before acting.
- Set `tier` on `start` to `LIGHT`, `MEDIUM` (default) or `FULL` for a limit of 2, 3 or 5 stagnant rounds. `max_rounds` sets a separate budget. Use `interrupt` or `resume` to pause or resume. The bound session also accepts `/aion pause` and `/aion resume`. Use `resolve` with `resolution` to record an external decision and `reopen` to reset round counters. Include `task_id` in each event.
- Every worker goes through Orca. Read `guide("protocols", "dispatch")`, check the installed agent and model catalog, then call `dispatch(packet, {agent, model, effort})`. Check `status(dispatchId)` for effective settings and successful execution before `report(dispatchId)`. Keep amendments and objections visible through all handoffs. Verify evidence files and what they establish. Never retry an uncertain launch without checking Orca.
- For a reviewed task, request independent `ts-critic` and `c-critic` reports for the same task and revision. Use `review(tsId, coldId)` and follow its `decision`. Only `allow-stop` permits approval. Keep working on `continue` or `rebuttal-required`. For rechecks use the original issue strings and arrays for `remaining_gap` and `required_next_change`.
- Use `guide("skills", "self-purify")` for reflection. `reflect({task_id, entries})` records experiences. `reflect({task_id, trials})` evaluates proposals. `reflect()` reads results. Two independent matching improvements are required for a recommendation. Adoption needs separate authorization.

## Selecting a check

`UserPromptSubmit` scans the first 4,096 characters of a prompt for Chinese and English task cues. A match adds at most two short hints. The hints never start a search, model, exploration or worker. They are deterministic suggestions that may miss implicit tasks or match quoted text. The host can ignore them or load a different check.

```js
const selected = aion.selectChecks("Compare baselines with different history lengths");
const checks = selected.map(name => aion.guide("checks", name));
```

`dispatch` applies the same selection to the packet's `objective` and `focus` together. It includes the selected guidance in the worker instructions and stores the names in `.aion/memory/<dispatchId>.json`. Set `packet.checks` to a list of names for an explicit selection, or `[]` for none. Unknown names fail before launch. The host still chooses whether to dispatch. Check the receipt against the returned evidence.

| Name | When to use the check |
| --- | --- |
| `data` | A loader, join or deduplication rule could merge different entities at one timestamp. |
| `forecast` | A recursive forecast might use future values, or output axes or constraints might be wrong. |
| `event` | An apparent effect starts early, follows another event or depends on one outlier. |
| `comparison` | An ablation, baseline or longer history changes the evaluated examples or scoring code. |
| `branches` | Competing routes need explicit tests, owners, merge criteria and rollback points. |
| `stalled` | Evidence conflicts or repeated attempts fail. An active Stop reminder flags two stagnant rounds if budget remains. |
| `search` | A search might miss a method family or its domain assumptions. |
| `reference` | Versions, limits or retry behavior affect an interface decision. |
| `report` | A plotted effect needs a check against the original records and matched controls. |
| `scope` | An operation expands in scope. Recheck authorization before acting. |
| `reuse` | Replicated gains suggest improving an existing skill or reconsidering a role. |

## Fixed-origin replay

```js
const forecast = aion.checkForecast({
  horizon: 2,
  variables: ["high", "low"],
  values: [[8, -2], [10, 4]],
  bounds: { low: { lower: -10 }, high: { upper: 40 } },
  orderedPairs: [["low", "high"]],
  fixedOriginReplay: [[8, -2], [11, 4]]
});
```

The second high changed, so `forecast.ok` is false and `forecast.issues` identifies the cell. Supply finite time-major rows in the declared variable order. Bounds are inclusive and pairs require the left value to be at most the right. Verify labels and timestamps against the source separately.

The host produces the optional replay by holding inputs and randomness fixed while perturbing hidden future targets. The check compares cells exactly. Investigate nondeterminism as well as leakage. A matching replay cannot rule out every leak. Omit the replay for rolling origins that legitimately observe new values.

## Comparing routes and reviewing objections

For a scored comparison, include the same `comparison` object in `start` and every supported `result`.

```js
const comparison = {
  metric: "MAE", direction: "minimize", sample: "common-origins-01", evaluator: "masked-mae-01"
};
```

Use `minimize` or `maximize`, a finite `score` and a distinct evidence identifier per sibling measurement. Run the shared evaluator on identical predictions first. The host verifies actual sample membership, masks, aggregation and evidence contents. AION checks the supplied identifiers. Without `comparison`, ordinary exploratory ranking remains available.

When `next.action` is `compare`, inspect `next.branch_ids`. Even a tie at zero needs fresh evidence or a refutation before expansion or approval. Submit another supported `result` for a tied leader with a fresh evidence identifier, or refute it with evidence. Request fresh reviews after the exploration changes.

For a non-approval with open issues, `review` returns `handoff.blockers` and `handoff.sources`. Each source retains the role, next required action and exact issues. Reuse the deduplicated issue strings as `blockers` in a rebuttal dispatch. If `restart_role` is `requirements-analyst`, have that role recheck the original task and artifacts first. Recheck both reviews against the updated revision.
