import { createHash } from "node:crypto";
import { copyFileSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { listGuides } from "./guide.mjs";

const source = fileURLToPath(new URL("../", import.meta.url));
const marker = ".aion-manifest.json";

function runtimeFiles() {
  const manifest = JSON.parse(readFileSync(join(source, "package.json"), "utf8"));
  const files = ["package.json", ...manifest.files.filter(name => !name.includes("*") && !name.startsWith("README"))];
  const templates = ".opencode/memory/template";
  for (const name of readdirSync(join(source, templates))) {
    if (/^[a-z-]+\.md$/.test(name)) files.push(join(templates, name));
  }
  for (const [section, names] of Object.entries(listGuides())) {
    if (section === "rules" || section === "checks") continue;
    for (const name of names) {
      files.push(join(".opencode", section, section === "skills" ? `${name}/SKILL.md` : `${name}.md`));
    }
  }
  return files;
}

function inventory(root, directory = "") {
  const files = Object.create(null);
  for (const name of readdirSync(join(root, directory)).sort()) {
    const path = join(directory, name);
    if (path === marker) continue;
    const full = join(root, path);
    const stat = lstatSync(full);
    if (stat.isDirectory()) Object.assign(files, inventory(root, path));
    else if (stat.isFile()) files[path] = createHash("sha256").update(readFileSync(full)).digest("hex");
    else throw new Error(`Unexpected link or special file in AION runtime: ${path}`);
  }
  return files;
}

export function installRuntime(project) {
  const home = join(project, ".aion");
  const target = join(home, "runtime");
  const existing = lstatSync(target, { throwIfNoEntry: false });
  let previous;
  if (existing) {
    const path = join(target, marker);
    if (!existing.isDirectory() || !lstatSync(path, { throwIfNoEntry: false })?.isFile()) {
      throw new Error(`Unmanaged AION runtime at ${target}`);
    }
    previous = readFileSync(path, "utf8");
    if (previous !== JSON.stringify(inventory(target))) {
      throw new Error(`Local changes in ${target}. Preserve them before running init again.`);
    }
  }
  const stage = mkdtempSync(join(home, ".install-"));
  const next = join(stage, "next");
  const backup = join(stage, "previous");
  try {
    for (const file of runtimeFiles()) {
      const path = join(next, file);
      mkdirSync(dirname(path), { recursive: true });
      copyFileSync(join(source, file), path);
    }
    const digest = JSON.stringify(inventory(next));
    if (previous === digest) return;
    writeFileSync(join(next, marker), digest);
    if (existing) renameSync(target, backup);
    try {
      renameSync(next, target);
    } catch (error) {
      if (existing) renameSync(backup, target);
      throw error;
    }
    if (existing) rmSync(backup, { recursive: true });
  } finally {
    if (!lstatSync(backup, { throwIfNoEntry: false })) rmSync(stage, { recursive: true, force: true });
  }
}
