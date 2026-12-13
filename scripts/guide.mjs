import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { checkGuide, checkNames } from "./research-checks.mjs";

const source = fileURLToPath(new URL("../.opencode/", import.meta.url));
const sections = ["agents", "protocols", "skills", "rules"];
const subject = /^[a-z][a-z-]*$/;

export const coordination = `Use the AION API from .aion/runtime/scripts/index.mjs at the project root. The host decides when to call each function.
Use Orca for every worker via dispatch(packet, {agent, model, effort}). Check status(id) and report(id). Never substitute native subagents.
Classify the task using guide("rules", "core"). Keep its governance order and stop conditions. Respect the session mode, falling back to the project mode. Only run init for requested project setup.
Use listGuides() to find subjects and guide(section, name) to read one at a time.
Use guide("checks", name) for a focused research check. On an unresolved review, preserve both sources in handoff and route open cold objections to the requirements analyst.
Read guide("skills", "planning") for competing hypotheses, guide("skills", "search") for evidence, and guide("skills", "self-purify") for reflection.
Use .aion/memory for project state. Keep constraints and unresolved blockers across handoffs.
For multi-stage work, ask requirements-analyst to audit validity before information-collector and coder. A blocked verdict forbids further launches.
Compare high-value peers before deeper exploration. Track branches with explore(event). Keep the original task, evidence and stop conditions in view.
Have ts-critic review milestones and c-critic independently review the original goal and files. Use review(tsId, coldId) for the two dispatches. Record lessons with reflect(event).`;

function portableSkill(name, body) {
  switch (name) {
    case "workspace-init":
      return body
        .replace(/- \*\*Run the init script first\*\*[\s\S]*?This handles git init,.*$/m, "Session startup repairs missing trace and memory files. Run `npx @ztxtech/aion init` only for requested project setup. Initialize Git separately only when authorized.")
        .replace(/Separate `interface mode`.*$/m, "Use the effective mode supplied by the hook. Without a session override, read `node .aion/runtime/bin/aion.mjs config mode` from the project root. The default is `autonomous`.")
        .replace("read `.opencode/protocols/` and `.opencode/evals/`, especially `dispatch`, `compaction`, `memory-sync`, and `runtime-events`", 'use `guide("protocols", name)` for `dispatch`, `compaction`, `memory-sync`, and `runtime-events` and check the project’s evaluation contracts');
    case "search":
      return body
        .replace("`websearch`/Exa for discovery, `webfetch` for page bodies", "available search tools for discovery, page retrieval tools for page bodies")
        .replace("use `github-search` explicitly", "search GitHub directly through its search interface, CLI or API");
    case "planning":
      return body.replace("## Brain-Storm", "Track competing branches with `explore(event)` and inspect the next action with `explore()`.\n\n## Brain-Storm")
        .replace("OpenCode TODO", "the project TODO list");
    case "self-purify":
      return body.replace("Run this skill", "Use `reflect(event)` to record entries and trials. Run this skill")
        .replace("If the proposed skill outperformed: create the skill, set `status: promoted`", "If both trials improved, `reflect(event)` records `recommended`. After authorized adoption, record `status: promoted`");
    default:
      return body;
  }
}

export function guide(section, name) {
  if (section === "checks") return checkGuide(name);
  if (section === "agents" && name === "agent") return coordination;
  if (!sections.includes(section) || typeof name !== "string" || !subject.test(name) ||
      (section === "rules" && name !== "core")) {
    throw new Error("Use listGuides() to list supported subjects.");
  }
  const path = section === "skills" ? join(name, "SKILL.md") : `${name}.md`;
  const body = readFileSync(join(source, section, path), "utf8")
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, "")
    .replace(/`(?:\.opencode\/)?memory\//g, "`.aion/memory/")
    .replace(/`(positive|negative|relation|decisions|context-snapshot|initial-prompt|evolution-log)\.md`/g, "`.aion/memory/$1.md`")
    .replace(/(?<![\w/])(?:\.opencode\/)?trace\.md\b/g, ".aion/trace.md")
    .replaceAll("`agent.md`", '`guide("agents", "agent")`')
    .replace(/`protocols\/([a-z-]+)\.md`/g, '`guide("protocols", "$1")`')
    .replace(/`([a-z-]+)` skill\b/g, '`guide("skills", "$1")`')
    .trim();
  if (section === "skills") return portableSkill(name, body);
  if (section === "protocols" && name === "dispatch") {
    return body.replace("## Required Fields", `Use \`dispatch(packet, {agent, model, effort})\` with a packet matching the schema below. Set \`role\` to the specialist guide name, or omit it for a generic worker. Include a nonempty \`amendments\` array for amended tasks and a nonempty \`blockers\` array of unique issue strings for rebuttal mode. Supply additional protocol names in \`protocols\` only when needed.

Optional \`checks\` names select focused instructions from \`listGuides().checks\`. Omit to select up to two from objective and focus, or use [] for none.

For compacted_context, populate .aion/memory/context-snapshot.md and set context_artifacts.primary_context to that path. For full_context, include the relevant history as full_context and explain why in context_artifacts.full_context_reason. The c-critic uses minimal_context.

## Required Fields`);
  }
  return body;
}

export function listGuides() {
  const catalog = Object.fromEntries(sections.map((section) => [
    section,
    readdirSync(join(source, section), { withFileTypes: true })
      .filter(entry => section === "skills"
        ? entry.isDirectory() && existsSync(join(source, section, entry.name, "SKILL.md"))
        : entry.isFile() && entry.name.endsWith(".md"))
      .map(entry => section === "skills" ? entry.name : entry.name.slice(0, -3))
      .filter(name => subject.test(name) && (section !== "rules" || name === "core")).sort(),
  ]));
  return { ...catalog, checks: checkNames };
}
