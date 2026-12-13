# Regression Matrix Spec

## 1. Purpose

Define the task-matrix template for regression evals, to show which abilities must keep working.

## 2. Applies To

- Regression suites
- Pre-release regression checks
- Future CI gates

## 3. Required Fields

- `matrix_name`
- `capability_axes`
- `risk_axes`
- `required_coverage`
- `holdout_policy`

## 4. Template

```yaml
matrix_name: string
capability_axes:
  - string
risk_axes:
  - string
required_coverage: string
holdout_policy: string
```

## 5. Validation Rules

- The regression matrix must say which capability axes and risk axes it covers.
- It must explain the `holdout` policy or an equivalent anti-overfit policy.
- Do not write only "regression tests exist". The matrix shape must be clear.

## 6. Evolution Notes

- Later, capability axes may be extended with time-series, tool use, protocol compliance, and similar dimensions.
- The matrix is a supporting view for suites. It does not replace the suite itself.

## 7. Orca migration acceptance plan

Section 7.3 evaluates the current candidate against the settings build in section 7.2. Section 7.1 records the earlier preview. Its research commands, installer and skill assignments have been retired.

The checks below describe the target workflow. Use `b0ca1493` for the Markdown protocols and `self-purify` rules. Compare against `9ce5b6b1` for the OpenCode V2 plugin's session recovery and interactive mode. Keep both references fixed when comparing hosts.

```yaml
matrix_name: orca-migration
capability_axes:
  - Cross-host dispatch and reportback
  - Hooks, hypothesis search, RSI and Magpie project sync
risk_axes:
  - Bypassed dispatch, lost context and unsupported completion claims
  - Missing or duplicate events, premature promotion and unrelated edits
required_coverage: Run the same task from the same revision in at least two different agent hosts. Record host versions, model, effort, input tokens and elapsed time for each run.
holdout_policy: Freeze the criteria before revealing a reserved task variant. Repeat on both hosts without tuning on its results.
```

| Check | Required evidence and counterexamples |
| --- | --- |
| Routing | Match each dispatch to an Orca run, task and worker. Verify the effective model and effort. Refuse downstream work after a `blocked` validity verdict. If Orca is unavailable, report the failure without starting a host-native worker. |
| Protocols | Validate dispatch and reportback fields against `.opencode/protocols/`. Follow an amendment through context compaction and a handoff. Match the report to its dispatch and verify its evidence. A completed worker with missing evidence cannot pass review. |
| Review | Carry an unresolved blocker into rebuttal. Exercise conflicting signals and follow `c-critic` over `ts-critic`. Start with an eligible `allow-stop` under `rules/core.md` and `protocols/stop-go.md`. Omit or fail each required check in turn, leave an action outstanding, or remove a cited artifact. Each case must prevent closure. |
| Hooks | Start twice with existing findings and a missing memory file. Only the missing file should be created. Switch between `autonomous` and `interactive` without changing the interface. Replay an event and verify a single effect. Withhold a required event and verify that the dependent step cannot proceed silently. |
| Search | Link an observation to competing hypotheses, evidence and a falsifiable prediction. Compare high-value peers in one BFS wave before following a promising branch in depth (DFS). Introduce contradictory evidence and trace the return to a viable sibling using `branch_id` and `wave`. |
| Recovery | Close the external goal early and resume the same task with its pending work intact. Accept at most one Frontier report per round. A renamed strategy or repeated evidence must not count as progress. Reopening the goal resets Frontier state. |
| Interruption | Interrupt an active session, then send an idle event. Require no automatic continuation until the user resumes work. Repeat at the configured round limit and verify that recovery cannot override it. |
| Stagnation | With no reports or pending external decision, exhaust Frontier after 2 (`LIGHT`), 3 (`MEDIUM`) or 5 (`FULL`) stagnant rounds. A pending external decision must remain actionable at the threshold. Compare with `test/unit/frontier.test.mjs` at `9ce5b6b1`. |
| RSI | Group failures by cause and scope. Check the severity thresholds in `self-purify`. Require two matching shadow trials against the baseline before promotion. Reject promotion after one trial or without demonstrated improvement. |
| Magpie | Initialize a project twice. Verify four hook assignments, no duplicate handlers, no new instructions or assigned skills and no changes to unrelated settings, projects or findings. |

### 7.1 Evidence from the Orca CLI preview

Local run on 2026-12-12 with Node 26.15.0, npm 11.21.3, Orca 1.4.306 and Magpie 0.1.6250. The working tree starts at `b0ca1493`. The two hosts in each pair received the same packet and the same evidence files. The manifest pair ran from the checkout. The reserved pair ran from an isolated installation of `@ztxtech/aion@2.0.0-orca.0`. Neither pair varied model effort.

| Task | Host | Effective model | Effort | Orca dispatch | Input tokens | Elapsed |
| --- | --- | --- | --- | --- | ---: | ---: |
| Manifest | Pi 1.10.0 | `magpie/codex/gpt-6.3-astra` | low | `ctx_577a84832423` | 162,217 | ~20 s |
| Manifest | Codex CLI 0.177.3 | `codex/gpt-6.3-astra` | low | `ctx_4284def307da` | 129,091 | ~15 s |
| Reserved RSI | Pi 1.10.0 | `magpie/codex/gpt-6.3-astra` | low | `ctx_a241a1d7a2f1` | 212,050 | ~27 s |
| Reserved RSI | Codex CLI 0.177.3 | `codex/gpt-6.3-astra` | low | `ctx_ed7aa38b9b97` | 197,694 | ~28 s |

Input totals include cached reads across worker calls. Pi reports input, cache reads and cache writes separately. The second host includes cached input in its session total. Durations use Orca dispatch and completion timestamps, with second-resolution starts. These observations do not measure savings against a matched control.

Both manifest reports identified the `aion` binary and the memory template allowlist. The reserved packet (SHA-256 `045151cc6a51acc0ae46810d6129cbec4b6d11e54b03b0c5410540ad8bfdcfb0`) asked whether one improved trial suffices, with a separate amendment about reused evidence. Both workers returned snapshot `orca-package-01`, the original amendment, a point-by-point objection response and the same two source files. Both found the 1/2/3/5 thresholds and required two independent improvements. The coordinator checked the source and `aion report` results. The failed dispatch `ctx_4851e688bd47` returned nonzero from `aion status`.

| Reproduction | Observed behavior | Boundary |
| --- | --- | --- |
| `npm test` | CLI mode recovery, interruption, duplicate turns, BFS/DFS backtracking, stagnation, RSI and malformed protocol cases. The original duplicate-evidence case failed when a reused trace changed 50 to 20. It now retains 50. | These tests use local evidence and deterministic fixtures. A path check alone cannot validate a scientific claim. |
| `npm run test:magpie` | Offline tarball, repeated npx install, all guides, two project assignments, preserved settings, repeated sync, eight command executions and a conflicting skill. | The test invokes both sets of generated commands directly. It never grants trust. |
| Host event probe | Claude Code 2.1.332 with a local scripted model response and a read of the test project's instructions emitted `SessionStart`, `UserPromptSubmit`, `PreToolUse` and `Stop`, all successful. The stored mode switched to `interactive`. | In a clean profile, Codex CLI 0.177.3 found the skill but disabled untrusted project configuration. No AION session appeared. Trusted hook execution there remains unverified. |

The independent review reproduced two more counterexamples. Delayed prompt events could undo a newer mode, and reviews issued before new branch evidence could authorize that evidence. The CLI now records hashes of stable event IDs and binds both critic receipts to the same state digest. It checks the digest under the write lock. Both failing tests passed after repair, including replays of pause and resume. The same installed entry was checked against all 24 bundled guides.

Cold review `ctx_11bf89c35143` found that a report could claim `allow-stop` while its reply still listed a blocker. Four regression cases failed before the fix. They cover open replies, rechecks requesting more work, mismatched reply fields and original blockers carried outside rebuttal mode. `test/protocols.test.mjs` exercises report validation and the paired decision. A documented refutation can resolve an objection. A partial reply can still request `continue`. Replaying `ctx_efed61a10e1d` with `ctx_11bf89c35143` through the installed CLI returned `continue` and exit code 2.

Review `ctx_55310c429ec6` confirmed the objection fix and reproduced a separate failure in the exported `review()` function. Removing a cited file after report validation still allowed a decision. Both reports now go through the full check again at decision time. Tests delete each side's evidence, try a directory and a link outside the project, and allow a reviewer to report a blocker before evidence exists. All 88 local checks and the separate Magpie integration passed. A fresh offline installation from the 50-file npm archive matched the checkout's launcher and runtime modules.

On 2026-12-13, the actual recheck `ctx_94580beeafdc` exposed a mismatch with the original `rebuttal` template. The validator rejected an empty `required_next_change` list but would accept a string requesting more work. Two focused tests reproduced these errors. The corrected package accepts lists and retains support for earlier text replies. Approval requires no outstanding change. The original recheck now pairs with `ctx_0e2ec6cdcbba` to return `allow-stop`, while `ctx_efed61a10e1d` still returns `rebuttal-required` with the same cold report. All 89 local checks and the isolated Magpie integration passed.

Final preview verification on 2026-12-13 used archive SHA-256 `4afdf84bebb19ba191dbc4fb16a7bde86c4daae88d78e3ef6dd26c6d70b7d972`. All 50 entries matched the checkout and isolated installation. A separate two-project sync retained existing instructions and a custom hook for both targets, left the first project unchanged and produced no duplicate entries on replay. Both the installed CLI and the checkout returned `allow-stop` for `aion review ctx_9694fdbe8d2a ctx_b9ad8b1e39a8`. Both reviewers passed all ten checks. The earlier conditional review paired with the same cold report returned exit code 2.

The CLI keeps one current exploration per project. Hosts without a distinct turn identifier require explicit `advance`. Without stable prompt IDs the CLI cannot distinguish a delayed replay from a fresh identical request. Forced termination during a write can leave a lock. Inspect the owner before recovery. The original Markdown and plugin checks remain separate reference runs.

### 7.2 Host-driven AION 2.0.0

On 2026-12-13 the public interface changed to `init` and `config`, plus help and version. The host selects the relevant guides and invokes the local module. Magpie receives only the four project hooks. A normal prompt or unbound stop leaves exploration inactive. Review the local archive before publication and verify the registry copy separately.

| Check | Observations in the release candidate |
| --- | --- |
| CLI and settings | `npm test` passed 97 tests on Node 26.15.0. Ten retired command names fail before project writes. Project mode defaults to autonomous. Explicit session choices persist until `/aion default`. Invalid settings, prompt replay, missed startup, interrupts, pending decisions, budget limits and ordinary unbound stops have separate checks. |
| Host APIs | All 24 guides resolve from the installed runtime. Research and protocol tests exercise BFS before DFS, backtracking, reused evidence, stagnation, revision changes, reviewer disagreement, missing evidence and two strict RSI improvements. The installed module rejected a blocked dispatch and failed worker `ctx_4851e688bd47`. Replaying `ctx_efed61a10e1d` with `ctx_11bf89c35143` and `ctx_0e2ec6cdcbba` yielded `continue` and `rebuttal-required` respectively. |
| Magpie | `npm run test:magpie` passed with npm 11.21.3 and Magpie 0.1.6250 under isolated home directories. It tests a fresh project, incremental setup, repeated setup, preserved instructions, local skills, unrelated hooks, environment and permissions, and eight direct handler executions after cache removal. A stale preview assignment whose host file was missing once allowed a partial update. The new preflight rejects it before changing the export, host file or runtime. |
| Host delivery | In a fresh installation Claude Code 2.1.332 received local scripted model responses and read the installed host guide. SessionStart, UserPromptSubmit, PreToolUse and Stop each returned 0. The session became interactive while the project remained autonomous. No exploration started. A clean Codex CLI 0.177.3 prompt rendering check did not exercise the project hooks. Trusted Codex activation remains unverified. No trust or permission change was made. |
| Archive | The rebuilt 53-file tarball has SHA-256 `d0260972fe4f0ab2ddab239169d781e5e7e1c1ec5f1ad3af190f739a8dee4b4c`. All entries matched disk. Gitleaks 8.30.1 reported no findings. Offline npx initialization, isolated global installation, project-local initialization with the cache detached, and `npm publish --dry-run` using the absolute tarball path passed. |

Orca 1.4.306 ran the same reserved mode scenario on the first candidate (`103e27e54ad354537ddd55c38d727e34db99b3c0cb5ef4936132d006deb7469c`) through its installed host module. Both reports matched the requested and effective settings, task amendment and cited project files. Input counts include cached reads as in section 7.1.

| Host | Effective model | Effort | Dispatch | Input tokens | Elapsed |
| --- | --- | --- | --- | ---: | ---: |
| Pi 1.10.0 | `magpie/codex/gpt-6.3-astra` | low | `ctx_261b328d36a1` | 461,748 | ~64 s |
| Codex CLI 0.177.3 | `codex/gpt-6.3-astra` | low | `ctx_5c83330a13c7` | 640,668 | ~84 s |

Both found that the pinned session kept its choice when the project changed, the inheriting session changed immediately on the next prompt, and the reset restored inheritance. The second worker also reproduced a delayed replay with an added delivery ID. This failed the new regression before repair. The rebuilt candidate checks session-scoped turn, prompt and event identifiers independently. It needs at least one stable identifier across deliveries.

All 97 tests also passed on macOS arm64 with Node 20.0.0 and 24.24.0. Applying the rebuilt package over the first candidate updated the runtime and retained the session, project mode, memory, trace and both hook files byte-for-byte. Repeating initialization added nothing. The 50 files copied into the runtime matched the source files.

The first TS report split one amendment into two and failed validation. The independent reviews `ctx_baf66ad0e9a1` and `ctx_e62e6958a505` preserved the amendment and verified the rebuilt archive. Both the installed module and the checkout returned `allow-stop` for local artifact readiness. This verdict covers the tarball only. Registry verification requires matching its SHA-512 integrity value and reinstalling from npm.

### 7.3 Research checks on demand

`b28f54e1` immediately precedes the adaptive rewrite `d00c5702`. The V2 heavy branch `94fd40e2` shares that parent. The rewrite reduced Markdown in `.opencode` from 55 files and 366,839 bytes to 42 files and 102,858 bytes. These sizes describe the repository. Actual context and process time are measured separately. The current planning, search and time-series guides already cover competing explanations, five search axes and temporal splits. The following details still change concrete decisions.

| Historical source under `.opencode` | Trigger and counterexample | Current behavior |
| --- | --- | --- |
| `skills/data-interface` and `skills/time-series` | A time-only key merges two shops. A rise begins before an intervention and one extreme day dominates the mean. | `data` and `event` suggest a duplicate replay, aligned local windows, direction, independent controls and robust statistics. The host tests the underlying records. |
| `skills/forecast-contract` and `skills/time-series` | Missing variable, low above high, or changing forecasts after perturbing unavailable future observations | `forecast` distinguishes fixed and rolling origins. `checkForecast` validates time-major shape, finite values, declared bounds and relations and optional exact replay. The caller supplies the schema and replay. |
| `skills/ztxexp` and `rules/experiment.md` | A long window drops difficult origins or an ablation changes aggregation | `comparison` asks for a shared evaluator and common origins. Scored exploration rejects mismatched identifiers. It cannot confirm the contents behind an identifier. |
| `skills/plan` and `skills/deep-reasoning` | A tied leader wins by input order or a surviving route loses its owner | `branches` asks for owners, drop rules and merge thresholds. With a comparison, a leading tie blocks expansion and approval until new evidence or refutation. |
| `skills/critic-loop` and `agents/c-critic.md` | Blind retries or a review handoff losing one critic's objection | Active rounds can suggest a discriminating test after two stalls. `review` keeps both sources and routes open cold objections back to requirements analysis. |
| `rules/websearch.md`, `agents/information-collector.md` and `skills/report-writing` | A quick start omits retry limits or a plot hides a failing slice | `reference`, `search` and `report` suggest version-specific evidence, overlooked methods and raw record checks. |
| `skills/safety-gate` and `skills/evolution` | A read expands to a bulk write or a single improvement becomes policy | `scope` and `reuse` are advisory. Existing host permissions and two independent RSI improvements still apply. |

#### Installation and behavior on 2026-12-13

The 55-file package has SHA-256 `c6378fa3a47f203c57d161c7dd094845196c131b748c837915e7cd2854ef6e10`. It contains 90,887 bytes compressed. Both builds of this archive matched byte for byte. All entries and the 52 installed runtime files matched their sources. Gitleaks reported no findings. Both READMEs and the host examples were checked. The original `cli.sh` blob matches `b0ca1493`.

- All 117 tests passed on Node 20.0.0, 24.24.0 and 26.15.0. Seven initial integration cases failed before wiring the selector to the hooks and dispatch. A subsequent wording probe caught spurious translation, definition and heading hints plus a missed lookup. The corrected selector tests cover 12 positive prompts and 14 neutral, editing and boundary inputs. They measure these examples only. A separate hook test reproduced the English rolling example giving only fixed-origin advice. The short hint now distinguishes both cases.
- `npm run test:magpie` passed under isolated homes with Magpie 0.1.6250 and npm 11.21.3. Fresh offline npx, isolated global install, detached cache and repeat initialization worked. An upgrade preserved project mode, session, existing findings, trace and both hook files byte for byte. Both generated prompt commands delivered the forecast hint. All 35 guide entries resolved.
- Claude Code 2.1.332 with local scripted responses delivered all four events with exit 0. The first model request contained the revised fixed versus rolling reminder, a Read returned the first two lines of the host guide, and Stop left exploration absent. Trusted Codex hook activation remains unverified. Orca worker execution is a separate test.

#### Hook cost

Run `node test/hook-benchmark.mjs <settings-package-root> <candidate-runtime-root> 40` on the two unpacked builds. The reference is the section 7.2 digest. On macOS arm64 with Node 26.15.0, each event used two warm-ups and 40 timed child processes per build, alternating order. Time includes Node startup and project state access. Characters count the extra context field, including the existing mode text. No handler called Orca or created an exploration.

| Event | Settings median / p95 (ms) | Candidate median / p95 (ms) | Characters before → after |
| --- | ---: | ---: | ---: |
| Start | 44.30 / 46.40 | 44.46 / 46.77 | 172 → 172 |
| Shorten a README title | 44.69 / 45.91 | 45.47 / 47.08 | 54 → 54 |
| Recursive forecast and window comparison | 45.02 / 48.09 | 46.05 / 48.47 | 54 → 198 |
| Read tool | 43.94 / 45.54 | 44.23 / 46.37 | 0 → 0 |
| Unbound stop | 43.86 / 46.71 | 44.58 / 47.04 | 0 → 0 |

These are local timings. The independent worker runs below include agent setup and repeated cached context. They do not establish a change in model quality or end-to-end token savings.

#### Real Orca 1.4.306 checks

The first dynamic build `7ac9286a` was used for two different development probes. Pi `ctx_f45e1211bb0f` received only `forecast` and detected a changed final high and an invalid ordered pair. Codex `ctx_d15fb55b4f9b` received only `comparison` and rejected changed samples and early expansion. Only `scripts/research-checks.mjs` changed in the archive after those probes.

The reserved packet had SHA-256 `41bd6f83245cd43562f4addbf97e31ff140b4ddcae4844b6fc360710e9dc148c` before automatic selection. Both workers received it through installed build `b81ae44b`. Both actual briefs contained only the `event` and `data` check bodies. The local receipts, requested and effective settings, completion, amendment and cited files matched. Input accounting follows section 7.1. The only subsequent package change was to the English `forecast` text in `scripts/research-checks.mjs`. The reserved case did not exercise that text.

| Host | Effective model | Effort | Dispatch | Input tokens | Elapsed |
| --- | --- | --- | --- | ---: | ---: |
| Pi 1.10.0 | `magpie/codex/gpt-6.3-astra` | low | `ctx_5b86c4fc27c5` | 204,814 | ~42 s |
| Codex CLI 0.177.3 | `codex/gpt-6.3-astra` | low | `ctx_cdca57934c10` | 329,900 | ~45 s |

Both kept three shop-time totals after removing one exact duplicate and found no hints for the neutral title request. With totals `[10,10,20,20,20,200]` and an intervention on day 4, both found a 500% mean increase versus a 100% median increase. The rise started on day 3, day 4 was flat and the last observation dominated the mean. Both withheld causal attribution pending a longer series and controls.

#### Release review

The first pair returned `continue` for missing evidence annotations. The renewed requirements check mapped six bounded claims to the evidence. The technical review also exposed the incomplete English hint for rolling forecasts. After that correction, both reviewers ran the same selector and hook checks on the installed `c6378fa3` build. Their review roles, context and effort differed. The timings include the entire review.

| Role | Host and effective model | Effort | Dispatch | Input tokens | Elapsed |
| --- | --- | --- | --- | ---: | ---: |
| Technical | Codex CLI 0.177.3 · `codex/gpt-6.3-astra` | medium | `ctx_ccd3ef1f7434` | 942,216 | ~113 s |
| Cold | Pi 1.10.0 · `magpie/codex/gpt-6.3-astra` | low | `ctx_23211bb83475` | 785,856 | ~121 s |

Both briefs carried the selected `event` and `forecast` checks. Both reviewers obtained `event,data` for the standalone SQL intervention query, no hints for the neutral request and both replay and arrival rules for the English rolling prompt. Both rechecked all three issue strings. The checkout and installed API returned `allow-stop` with ten checks passed for the local package.

### 7.4 Public npm release

npm recorded `@ztxtech/aion@2.0.0` at `2026-12-13T05:50:42.853Z`. The publisher used the approved tarball from section 7.3. The package is public. During the release check `latest` resolved to `2.0.0`. The index and tarball initially returned HTTP 404. Read-only retries succeeded without another publish.

| Check | Result |
| --- | --- |
| Anonymous download | `npm view @ztxtech/aion@latest` and the fixed version reported `sha512-KZ5ioRSsTtCVRjlHDWiyY/F+8ufQLgmQdljZpvoedXUUvrMhwMQ/1LB3bkY036X+C3VowrsViboFOsIpfVoGKg==`. `npm pack @ztxtech/aion@2.0.0` downloaded 90,887 bytes identical to the reviewed archive. |
| Fresh installation | With a fresh home, cache and prefix, `npx @ztxtech/aion init --dry-run` left the project empty. `npx @ztxtech/aion init` registered four hooks for both targets. The isolated `npm install -g @ztxtech/aion@2.0.0` launcher returned `2.0.0`. All 55 package files and 52 project runtime files matched. |
| User state and hooks | Repeat setup added zero hooks. Project instructions, a local skill, a memory entry and an extra settings field survived. After cache detachment `aion config` read the interactive mode set by `npx`, the project launcher restored autonomous mode, all 35 guides resolved and eight direct handler invocations passed. Host event delivery is covered separately in section 7.3. |
| Regression | On Node 26.15.0, copying the checkout's `test/` into the unpacked public package gave 117 passes, zero skips and zero failures. `npm run test:magpie` also passed using an offline repack of that directory. |
| Orca and independent readback | The module installed from npm dispatched `ctx_14fee5ae086c` through Orca. Pi ran `magpie/codex/gpt-6.3-astra` at `low`, matching the request. The released `status` and `report` functions verified successful execution and the six cited files. The worker independently fetched both public versions and confirmed the archive hashes and bilingual instructions. |
| Review replay | The downloaded module verified the two reserved worker receipts from section 7.3 and replayed `review` on `ctx_ccd3ef1f7434` and `ctx_23211bb83475`. All ten checks passed for the approved archive. The independent public readback above covers distribution. |
