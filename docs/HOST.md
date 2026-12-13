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

## Run one worker with Orca

Use the same project root throughout. The host is the agent session you are talking to. Magpie assigns the project's four hooks to that host. AION provides the checks and keeps the receipts. The host decides when a second opinion is useful and asks Orca to run it.

### Check the project

1. Install [Magpie](https://github.com/yetone/magpie) with `library project` support. If you want Magpie to manage model access, connect the provider in **Providers → Add provider** and select each agent's model in **Agents**. If your agents already have working model access, leave those settings in place. `aion init` only registers project hooks in Magpie.
2. Open the project in [Orca](https://github.com/stablyai/orca). Start your main agent in that worktree. Use its local terminal for the commands below. Run `npx @ztxtech/aion init --dry-run` to preview the plan, then `npx @ztxtech/aion init` to apply it. Add `--agents codex` or `--agents claude` to both commands to configure a single host.
3. Check the assignments in **Magpie → Library → Projects** or use `magpie library project hook list "$PWD" --json`. If you set `MAGPIE_BIN`, use `"$MAGPIE_BIN"` in place of `magpie`. Look for four `aion-…` keys under `hooks` with the intended host IDs. `verified: true` checks registration. To check delivery, start a fresh session where project hooks are permitted and inspect the `SessionStart` event for the AION mode and guide path.

### Pick a worker

Run the following in an Orca coordinator session. AION uses `orca` on macOS and `orca-ide` on Linux by default. If necessary, set `ORCA_CLI_COMMAND` to the executable path in the environment that starts the host. Use that executable for the checks below as well.

```sh
orca worktree current --json
orca agent installed --environment local --worktree current --json
orca agent models --agent pi --environment local --worktree current --json
```

Check `result.worktree.path` against the project root. Pick an ID from `result.agents[].id` and use it in place of `pi` if needed. From the matching model entry, copy `id` and one of its `efforts[].value` strings. Preserve any provider prefix. `init --agents` selects hook recipients. The `agent` below selects a worker independently.

### Dispatch and inspect the result

This example launches one real Pi worker to audit AION's hook registration code and may consume model quota. Check the model and effort against your catalog first. In the coordinator's project terminal, run `node` and enter both blocks in the same Node session.

```js
const { existsSync } = await import("node:fs")
const scripts = existsSync(".aion/runtime/scripts/index.mjs") ? ".aion/runtime/scripts" : "scripts"
const aion = await import(`./${scripts}/index.mjs`)
const choice = { agent: "pi", model: "magpie/codex/gpt-6.3-astra", effort: "low" }
const packet = {
  task_id: "hook-contract-audit",
  role: "worker",
  objective: "Explain what AION verifies when registering project hooks with Magpie.",
  focus: [
    `Read only ${scripts}/magpie-sync.mjs and cite that project-relative path in evidence.`,
    "List the four host event names and explain why verified can be true while hookActivation is unverified."
  ],
  constraints: [
    "Read source only. Do not access private files or live configuration.",
    "Do not run the module, invoke Magpie, edit files, use the network or launch workers."
  ],
  checks: [],
  output: "reportback",
  validity: "valid"
}
const receipt = aion.dispatch(packet, choice)
console.log(receipt.dispatchId, receipt.launch)
```

Keep the `dispatchId`. Run the next block as often as needed, without submitting the job again. After restarting Node, import the module again and replace `receipt.dispatchId` with the saved ID in quotes.

```js
{
  const state = aion.status(receipt.dispatchId)
  console.log(state.status, state.outcome, state.launch)
  if (state.executionSucceeded) {
    const result = aion.report(state.dispatchId)
    console.log(result.status, result.completed_work, result.remaining_gaps, result.evidence)
  }
}
```

Compare `launch` with `choice` and check the report status. A successful execution can still report `partial` or `blocked`. Open the cited `magpie-sync.mjs` and compare its `events` map with the worker's list of `SessionStart`, `UserPromptSubmit`, `PreToolUse` and `Stop`. The return value `verified: true` confirms registration against project files and the Magpie export. `hookActivation: "unverified"` means delivery still needs a check in a trusted host session.

AION stores the receipt in `.aion/memory/<dispatchId>.json` and the event sequence in `.aion/trace.md`.

| Symptom | What to check |
| --- | --- |
| The preview works but setup fails | The preview only builds a plan. Check `MAGPIE_BIN`, `library project` support and conflicting project assignments. |
| Hooks appear in Magpie but the host is silent | Check the project path, the selected host, its hook log and existing trust settings. Start a fresh session. |
| Orca cannot find a worker or model | Confirm the current worktree, install or configure that agent and query its model and effort list again. |
| A launch times out or a receipt is missing | Check the Orca run history before retrying. With a known ID use `orca orchestration worker-show --dispatch "$ID" --full --json`. Look for matching requested and effective settings and a completed outcome. |

For a real task, replace the sample objective, evidence and constraints. Use the task validity assessment. Carry every amendment forward and stop dispatch if the task is blocked. For an independent review pair, use distinct `ts-critic` and `c-critic` workers on the same task and revision. After both reports validate, call `aion.review(tsId, coldId)` and inspect its `decision` and any `handoff`.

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
