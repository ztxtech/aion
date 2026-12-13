#!/usr/bin/env node
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { configure } from "../scripts/aion-session.mjs";

const { version } = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8"));
const usage = `AION ${version}

  aion init [--agents codex,claude] [--dry-run]  Set up project memory and Magpie hooks
  aion config                                     Show project settings
  aion config mode [autonomous|interactive]       Read or set the project mode
  aion --version                                  Show the installed version`;

const [command, ...args] = process.argv.slice(2);
try {
  if (!command || ["--help", "-h", "help"].includes(command) ||
      (["init", "config"].includes(command) && args.length === 1 && ["--help", "-h"].includes(args[0]))) {
    console.log(usage);
  } else if (["--version", "-v"].includes(command) && !args.length) {
    console.log(version);
  } else if (command === "config" && (!args.length || (args[0] === "mode" && args.length <= 2))) {
    console.log(JSON.stringify(configure(process.cwd(), args[1])));
  } else if (command === "init") {
    const { values } = parseArgs({ args, options: {
      agents: { type: "string", default: "codex,claude" },
      "dry-run": { type: "boolean" },
    } });
    const { setup } = await import("../scripts/magpie-sync.mjs");
    console.log(JSON.stringify(setup(values.agents.split(","), values["dry-run"])));
  } else {
    throw new Error("Expected init or config. Run aion --help.");
  }
} catch (error) {
  console.error(`AION: ${error.message}`);
  process.exitCode = 1;
}
