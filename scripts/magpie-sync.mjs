import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { initialize } from "./aion-session.mjs";
import { installRuntime } from "./runtime.mjs";

const destinations = new Map([
  ["codex", ".codex/hooks.json"],
  ["claude", ".claude/settings.local.json"],
]);
const events = new Map([
  ["session-start", "SessionStart"],
  ["prompt", "UserPromptSubmit"],
  ["before-tool", "PreToolUse"],
  ["turn-end", "Stop"],
]);
const aionHandler = /(?:\/bin\/aion\.mjs['"]?\s+hook\b|\/\.aion\/runtime\/scripts\/hook\.mjs\b)/;

function projectCommand(args, input) {
  const app = "/Applications/magpie.app/Contents/MacOS/magpie";
  const binary = process.env.MAGPIE_BIN || (existsSync(app) ? app : "magpie");
  const result = spawnSync(binary, ["library", "project", ...args], {
    encoding: "utf8", input, timeout: 30000, maxBuffer: 8 * 1024 * 1024,
  });
  if (result.error) throw new Error(`Cannot run Magpie (${result.error.code}). Check MAGPIE_BIN.`);
  if (result.status !== 0) throw new Error(`Magpie project ${args[0]} failed (${result.status})`);
  return result.stdout;
}

function quote(value) {
  return `'${value.replaceAll("'", "'\\''")}'`;
}

function registration(root, agents) {
  const key = createHash("sha256").update(root).digest("hex").slice(0, 12);
  const handler = join(root, ".aion", "runtime", "scripts", "hook.mjs");
  const hooks = [...events].map(([event, trigger]) => ({
    name: `aion-${key}-${event}`,
    event,
    command: `${quote(process.execPath)} ${quote(handler)} ${trigger} ${quote(root)}`,
    timeout: 10,
  }));
  return {
    kind: "magpie-project",
    version: 1,
    hooks: Object.fromEntries(hooks.map(({ name }) => [name, agents])),
    need: { hooks },
  };
}

function checkHooks(root, agents, desired, actual, verify) {
  for (const item of actual.need?.hooks ?? []) {
    if (!Object.hasOwn(desired.hooks, item.name) && aionHandler.test(item.command) &&
        agents.some(agent => actual.hooks?.[item.name]?.includes(agent))) {
      throw new Error(`Conflicting AION hook ${item.name} in Magpie. Check the project assignments.`);
    }
  }
  for (const hook of desired.need.hooks) {
    const saved = actual.need?.hooks?.find(item => item.name === hook.name);
    if (saved && (saved.command !== hook.command || saved.event !== hook.event || saved.timeout !== hook.timeout)) {
      throw new Error(`Conflicting Magpie definition for ${hook.name}. Check the existing AION hook in Magpie.`);
    }
    for (const agent of agents) {
      const file = join(root, destinations.get(agent));
      const settings = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
      const groups = settings.hooks?.[events.get(hook.event)] ?? [];
      const commands = groups.flatMap(group => group.hooks ?? []).filter(item => item.type === "command");
      const matches = commands.filter(item => item.command === hook.command);
      const conflict = commands.some(item => item.command !== hook.command && aionHandler.test(item.command));
      const assigned = actual.hooks?.[hook.name]?.includes(agent);
      if (conflict || matches.length > 1 || (matches.length && (!assigned || matches[0].timeout !== hook.timeout))) {
        throw new Error(`Conflicting AION hook in ${file}. Check ${hook.name} in Magpie.`);
      }
      if (verify && (!saved || !assigned || matches.length !== 1)) {
        throw new Error(`Missing ${hook.name} for ${agent}. Check ${file} and sync the project in Magpie.`);
      }
    }
  }
}

export function setup(targets, dryRun = false) {
  const root = realpathSync(process.cwd());
  const agents = [...new Set(targets)].sort();
  if (!agents.length || agents.some(agent => !destinations.has(agent))) {
    throw new Error("Expected --agents codex,claude or one of those agents");
  }
  const desired = registration(root, agents);
  if (dryRun) return desired;
  const projects = JSON.parse(projectCommand(["--json"]));
  const project = projects.find(item => item.dir === root ||
    (existsSync(item.dir) && realpathSync(item.dir) === root));
  const dir = project?.dir ?? root;
  const exported = () => JSON.parse(projectCommand(["export", dir]));
  const actual = project ? exported() : {};
  checkHooks(root, agents, desired, actual, false);
  const added = Object.keys(desired.hooks).filter(name =>
    agents.some(agent => !actual.hooks?.[name]?.includes(agent)));
  const state = initialize(root);
  installRuntime(root);
  if (added.length) projectCommand(["apply", "-", dir], JSON.stringify(desired));
  checkHooks(root, agents, desired, exported(), true);
  return { ...state, agents, added, verified: true, verification: "project files and Magpie export",
    hookActivation: "unverified", next: "Check hook permissions in a new trusted host session." };
}
