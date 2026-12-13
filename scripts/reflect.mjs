import { appendFileSync, lstatSync, mkdirSync, readFileSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';

const memory = '.aion/memory';
const prefix = '    AION: ';
const thresholds = { blocker: 1, high: 2, medium: 3, low: 5 };
const key = row => JSON.stringify([row.root_cause, row.scope]);

function fields(value, names) {
  const result = {};
  for (const name of names) {
    if (typeof value?.[name] !== 'string' || !value[name].trim()) return null;
    result[name] = value[name].trim();
  }
  return result;
}

function journal(name) {
  const path = join(memory, name + '.md');
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.nlink !== 1) throw new Error('Expected private file: ' + path);
  const rows = readFileSync(path, 'utf8').split('\n')
    .filter(line => line.startsWith(prefix)).map(line => JSON.parse(line.slice(prefix.length)));
  function add(row) {
    appendFileSync(path, '\n' + prefix + JSON.stringify(row) + '\n');
    rows.push(row);
  }
  return { rows, add };
}

function update(input) {
  const positive = journal('positive');
  const negative = journal('negative');
  const log = journal('evolution-log');
  const gaps = new Map(log.rows.map(row => [key(row), row]));
  const summary = added => ({ added, positive: positive.rows.length, negative: negative.rows.length, gaps: [...gaps.values()] });
  const task = fields(input, ['task_id']);
  if (!task) return summary(0);
  const prior = new Set(gaps.keys());
  let added = 0;
  for (const raw of input.entries ?? []) {
    const entry = fields(raw, ['trigger', 'action', 'outcome', 'evidence', 'root_cause', 'scope']);
    if (!entry || !['success', 'failure'].includes(entry.outcome)) continue;
    const target = entry.outcome === 'success' ? positive : negative;
    if (target === negative) {
      if (typeof raw.severity !== 'string' || !Object.hasOwn(thresholds, raw.severity)) continue;
      entry.severity = raw.severity;
    }
    const row = { ...task, ...entry };
    if (target.rows.some(old => JSON.stringify(old) === JSON.stringify(row))) continue;
    target.add(row);
    added++;
  }

  const groups = new Map();
  for (const row of negative.rows) {
    const id = key(row);
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(row);
  }
  for (const [id, rows] of groups) {
    const severity = Object.keys(thresholds).find(level =>
      new Set(rows.filter(row => row.severity === level).map(row => row.task_id)).size >= thresholds[level]);
    if (!severity) continue;
    const { root_cause, scope } = rows[0];
    const occurrences = new Set(rows.map(row => row.task_id)).size;
    const gap = gaps.get(id) ?? { root_cause, scope, status: 'proposed', trials: [] };
    if (gap.occurrences !== occurrences || gap.severity !== severity) {
      const next = { ...gap, occurrences, severity };
      log.add(next);
      gaps.set(id, next);
    }
  }

  for (const raw of input.trials ?? []) {
    const trial = fields(raw, ['root_cause', 'scope', 'proposal', 'metric', 'direction',
      'baseline_evidence', 'candidate_evidence']);
    if (!trial || raw.applicable !== true || !['min', 'max'].includes(trial.direction) ||
        !Number.isFinite(raw.baseline) || !Number.isFinite(raw.candidate) ||
        trial.baseline_evidence === trial.candidate_evidence) continue;
    const id = key(trial);
    const gap = gaps.get(id);
    if (!prior.has(id) || gap.status !== 'proposed' || groups.get(id)?.some(row => row.task_id === task.task_id)) continue;
    const evidence = [trial.baseline_evidence, trial.candidate_evidence];
    if (gap.trials.some(old => old.task_id === task.task_id || old.proposal !== trial.proposal ||
        old.metric !== trial.metric || old.direction !== trial.direction ||
        evidence.includes(old.baseline_evidence) || evidence.includes(old.candidate_evidence))) continue;
    const trials = [...gap.trials, { ...task, ...trial, baseline: raw.baseline, candidate: raw.candidate }];
    const improved = trials.every(item => item.direction === 'min' ? item.candidate < item.baseline : item.candidate > item.baseline);
    const status = trials.length < 2 ? 'proposed' : improved ? 'recommended' : 'deprecated';
    const next = { ...gap, trials, status };
    log.add(next);
    gaps.set(id, next);
  }
  return summary(added);
}

export function reflect(event = {}) {
  if (!event || typeof event !== 'object' || Array.isArray(event)) throw new Error('Invalid reflection');
  for (const rows of [event.entries, event.trials]) {
    if (rows === undefined) continue;
    if (!Array.isArray(rows) || rows.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error('Invalid reflection');
    }
  }
  const lock = join(memory, '.reflect.lock');
  mkdirSync(lock);
  try {
    return update(event);
  } finally {
    rmdirSync(lock);
  }
}
