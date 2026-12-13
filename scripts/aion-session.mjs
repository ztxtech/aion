import { createHash, randomUUID } from 'node:crypto';
import { linkSync, lstatSync, mkdirSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextStep, sessionAction } from './explore.mjs';
import { promptChecks } from './research-checks.mjs';

const templates = fileURLToPath(new URL('../.opencode/memory/template/', import.meta.url));
const trace = `# AION Pipeline Trace

| Time | Phase | Actor | Evidence | Next gate |
|------|-------|-------|----------|-----------|
`;

function hasFile(path) {
  const stat = lstatSync(path, { throwIfNoEntry: false });
  if (stat && !stat.isFile()) throw new Error(`Expected regular file: ${path}`);
  return Boolean(stat);
}

function publish(path, data, replace = false) {
  const temp = join(dirname(path), `.aion-${randomUUID()}.tmp`);
  try {
    writeFileSync(temp, data, { flag: 'wx', mode: 0o600 });
    if (replace) renameSync(temp, path);
    else linkSync(temp, path);
  } catch (error) {
    if (replace || error.code !== 'EEXIST' || !hasFile(path)) throw error;
  } finally {
    rmSync(temp, { force: true });
  }
}

function projectDirectory(project, create) {
  const dir = join(realpathSync(project), '.aion');
  if (create) mkdirSync(dir, { recursive: true, mode: 0o700 });
  const stat = lstatSync(dir, { throwIfNoEntry: false });
  if (stat && !stat.isDirectory()) throw new Error(`Expected directory: ${dir}`);
  if (create && !hasFile(join(dir, '.gitignore'))) publish(join(dir, '.gitignore'), '*\n');
  return dir;
}

export function configure(project, mode) {
  const modes = ['autonomous', 'interactive'];
  if (mode !== undefined && !modes.includes(mode)) throw new Error('Expected autonomous or interactive mode');
  const path = join(projectDirectory(project, mode !== undefined), 'config.json');
  const config = hasFile(path) ? JSON.parse(readFileSync(path, 'utf8')) : {};
  if (!config || typeof config !== 'object' || Array.isArray(config) ||
      (config.mode !== undefined && !modes.includes(config.mode))) throw new Error('Invalid .aion/config.json');
  if (mode !== undefined && config.mode !== mode) {
    config.mode = mode;
    publish(path, JSON.stringify(config, null, 2) + '\n', true);
  }
  return { mode: config.mode ?? 'autonomous' };
}

export function initialize(project) {
  const root = realpathSync(project);
  const config = projectDirectory(root, true);
  const memory = join(config, 'memory');
  mkdirSync(memory, { recursive: true, mode: 0o700 });
  if (!lstatSync(memory).isDirectory()) throw new Error(`Expected directory: ${memory}`);
  const created = [];
  for (const name of ['memory', 'positive', 'negative', 'relation', 'progress', 'features',
    'decisions', 'todo-map', 'completion-gate', 'initial-prompt', 'context-snapshot', 'evolution-log', 'trace']) {
    const target = join(name === 'trace' ? config : memory, `${name}.md`);
    if (hasFile(target)) continue;
    const source = join(templates, `${name}.md`);
    if (hasFile(source)) publish(target, readFileSync(source, 'utf8').replaceAll('.opencode/', '.aion/'));
    else if (name === 'trace') publish(target, trace);
    else throw new Error(`Missing template: ${source}`);
    created.push(relative(root, target));
  }
  return { root, memory, created };
}

function requestedMode(prompt) {
  const text = prompt.trim().toLowerCase().replaceAll('’', "'");
  if (text === '/aion auto') return 'autonomous';
  if (text === '/aion interactive') return 'interactive';
  if (text === '/aion default') return 'inherit';
  const phrase = text.replace(/^(?:please |请)/, '').replace(/[.!。！]+$/, '');
  if (/^(?:i'm leaving|i have to go|gotta go|stepping away|stop asking me|run fully autonomous|full auto|(?:switch|set) to auto(?:nomous)?|disable interactive|i won't be here|don't bother)$/.test(phrase) ||
      /^(?:我要走了|我先走了|我离开一下|不用问我|别再问我了|你自己决定|(?:切换到|切到|开启|启用|进入)?(?:全自动|自动|自主)模式|关闭交互模式)$/.test(phrase)) return 'autonomous';
  if (/^(?:i'm back|i'm here|switch to interactive|enable interactive|ask me|check in with me|let me weigh in|i'm watching)$/.test(phrase) ||
      /^(?:我回来了|我在|先问我|问我|让我参与|(?:切换到|切到|开启|启用|进入)?交互模式|关闭自动模式)$/.test(phrase)) return 'interactive';
}

function applyPrompt(input, memory, key, state, current) {
  const mode = requestedMode(input.prompt);
  const action = new Map([['/aion pause', 'interrupt'], ['/aion resume', 'resume']]).get(input.prompt.trim());
  if (!mode && !action) return { mode: current };
  const receipts = [];
  const receiptPath = (...parts) => join(memory,
    `prompt-${createHash('sha256').update(JSON.stringify([key, ...parts])).digest('hex')}`);
  try {
    for (const field of ['turn_id', 'prompt_id', 'event_id']) {
      const value = input[field];
      if (!(typeof value === 'string' && value.trim()) && !Number.isSafeInteger(value)) continue;
      if (hasFile(receiptPath(value))) return { mode: current };
      const path = receiptPath(field, value);
      try {
        writeFileSync(path, '', { flag: 'wx', mode: 0o600 });
        receipts.push(path);
      } catch (error) {
        if (error.code === 'EEXIST' && hasFile(path)) return { mode: current };
        throw error;
      }
    }
    if (mode && mode !== current) publish(state, `${mode}\n`, true);
    if (!action) return { mode };
    const applied = sessionAction(memory, key, action);
    return { mode: current, detail: applied ? ` Exploration: ${action}.` : ' No matching exploration.' };
  } catch (error) {
    for (const path of receipts) rmSync(path, { force: true });
    throw error;
  }
}

export function session(event, project) {
  if (!project || !isAbsolute(project)) throw new Error('Missing project root');
  const root = realpathSync(project);
  let input;
  try {
    input = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    throw new Error('Expected JSON on stdin');
  }
  if (!['SessionStart', 'UserPromptSubmit', 'PreToolUse', 'Stop'].includes(event) || input?.hook_event_name !== event) {
    throw new Error('Unsupported or mismatched hook_event_name');
  }
  const { session_id: id, cwd, prompt } = input;
  if (typeof id !== 'string' || !id.trim()) throw new Error('Missing session_id');
  if (event === 'UserPromptSubmit' && typeof prompt !== 'string') throw new Error('Missing prompt');
  if (event === 'PreToolUse' && (typeof input.tool_name !== 'string' || !input.tool_name.trim())) {
    throw new Error('Missing tool_name');
  }
  if (typeof cwd !== 'string' || !isAbsolute(cwd)) throw new Error('Expected absolute cwd');
  const dir = realpathSync(cwd);
  const path = relative(root, dir);
  if (isAbsolute(path) || path.split(sep)[0] === '..' || !lstatSync(dir).isDirectory()) {
    throw new Error('Expected cwd inside this project');
  }
  const { memory, created } = initialize(root);
  const key = createHash('sha256').update(id).digest('hex');
  const state = join(memory, `session-${key}.md`);
  const known = hasFile(state);
  if (!known) publish(state, 'inherit\n');
  const current = readFileSync(state, 'utf8').trim();
  if (!['autonomous', 'interactive', 'inherit'].includes(current)) throw new Error('Invalid session mode');
  const { mode: preference, detail = '' } = event === 'UserPromptSubmit'
    ? applyPrompt(input, memory, key, state, current) : { mode: current };
  const mode = preference === 'inherit' ? configure(root).mode : preference;
  if (event === 'PreToolUse') {
    if (/^(?:(?:functions|collaboration)[._])?(?:agent|task|spawn_agent|followup_task|subagent|send_input|resume_agent|send_message)$/i.test(input.tool_name.trim())) {
      console.log(JSON.stringify({ hookSpecificOutput: {
        hookEventName: event, permissionDecision: 'deny', permissionDecisionReason: 'Use Orca for workers. See .aion/runtime/docs/HOST.md.',
      } }));
    }
    return;
  }
  if (event === 'Stop') {
    if (input.interrupted === true || ['interrupted', 'cancelled', 'user_cancelled'].includes(input.stop_reason)) {
      sessionAction(memory, key, 'interrupt');
      return;
    }
    if (input.stop_hook_active || mode === 'interactive') return;
    const task = sessionAction(memory, key, 'idle', input.turn_id);
    if (!task || task.frontier.status !== 'active' ||
        (task.max_rounds && task.frontier.round >= task.max_rounds)) return;
    const hint = task.comparison && nextStep(task).action === 'compare'
      ? ' Resolve the tie with fresh evidence on the same sample. See guide("checks", "comparison").'
      : task.frontier.stagnantRounds >= 2
        ? ' Test one alternative explanation before another attempt. See guide("checks", "stalled").' : '';
    console.log(JSON.stringify({ decision: 'block', reason: `AION round ${task.frontier.round} is unfinished. Check the active exploration and its evidence in .aion/memory/explore.json before advancing.${hint}` }));
    return;
  }
  const policy = mode === 'interactive' ? '关键选择先询问用户' : '在授权范围内自主推进';
  const recovered = event !== 'SessionStart' && (!known || created.length);
  const details = event === 'SessionStart' || recovered
    ? ` ${recovered ? 'Recovered missing session state. ' : ''}按需读取 .aion/runtime/docs/HOST.md。Exploration session: ${key}` : '';
  const hints = event === 'UserPromptSubmit' ? promptChecks(prompt) : '';
  const additionalContext = `AION ${mode}，${policy}。此策略不授予额外权限。所有智能体调度必须经 Orca。${details}${detail}${hints ? '\n' + hints : ''}`;
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext } }));
}
