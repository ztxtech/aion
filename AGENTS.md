# AGENTS

The host runs AION research on this branch. Orca runs all workers. The original rules and role descriptions live in `.opencode/`.

Read the kernel ONCE in this exact order before doing anything else:

1. `.opencode/readme.md` — structure index and skill-loading rules
2. `.opencode/rules/core.md` — governance, task levels, hard rules
3. `.opencode/agents/agent.md` — main agent system prompt

Then classify the task level (L0–L3) and go directly into execution. Do not read `data/*.csv` files in full or bulk-load protocols or multiple skills at startup.

On this branch, use the host bindings in `docs/HOST.md` in place of host-specific calls in the original kernel. Import `scripts/index.mjs` from the checkout or `.aion/runtime/scripts/index.mjs` from an initialized project. The host chooses relevant steps and loads one guide at a time with `guide(section, name)`. Keep working memory under `.aion/`.

Use `init` only to set up a project and its Magpie hooks. Users and hosts can change AION mode through `config`. Use the project-local launcher if another `aion` is already installed. Respect explicit session choices and permissions.

Route every worker through `dispatch(packet, {agent, model, effort})` and verify `status(id)` and `report(id)`. Use `review(tsId, coldId)` for the independent critics. Never fall back to native subagents.

If goal mode is available, check `get_goal` at startup. When a goal is active, treat it as the task directive and iterate within its permissions and budget. Preserve the user's pause or cancellation.
