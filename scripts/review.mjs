import { realpathSync, statSync } from "node:fs";
import { isAbsolute, relative, sep } from "node:path";

const text = (value) => typeof value === "string" && value.trim().length > 0;
const strings = (value) => Array.isArray(value) && value.every(text);
const checks = [
  "brainstorm", "deep_reasoning", "critic_loop", "ts_critic", "c_critic",
  "search_coverage", "todo_semantics", "report_evidence", "figure_analysis", "visual_test_loop",
];

function checkGate(report, task) {
  const gate = report.stop_go;
  if (!strings(report.blockers) || !gate || gate.protocol_version !== "0.2.0" ||
      !text(gate.reason) || !text(gate.next_required_action) ||
      !["continue", "rebuttal-required", "allow-stop"].includes(gate.signal) ||
      !["current_step", "current_loop", "full_task"].includes(gate.scope) ||
      !Number.isSafeInteger(gate.remaining_action_count) || gate.remaining_action_count < 0 ||
      typeof gate.complete_state !== "boolean" ||
      checks.some(name => !["pass", "fail"].includes(gate.closure_checks?.[name]))) {
    throw new Error(`Invalid stop-go packet from ${report.role}`);
  }
  if (gate.signal === "allow-stop" && task?.blockers?.length && task.mode !== "rebuttal") {
    throw new Error("Original blockers require a rebuttal before approval");
  }
  if (gate.signal === "allow-stop" &&
      (report.status !== "done" || report.remaining_gaps.length || report.follow_up_actions.length ||
       report.can_self_continue || report.blockers.length || gate.scope !== "full_task" ||
       !gate.complete_state || gate.remaining_action_count !== 0 ||
       Object.values(gate.closure_checks).some(value => value !== "pass"))) {
    throw new Error(`Premature allow-stop from ${report.role}`);
  }
}

function requiredChanges(changes) {
  if (!text(changes)) return changes;
  return changes.trim().toLowerCase() === "none" ? [] : [changes];
}

function checkRebuttal(report, task) {
  const recheck = report.role === "ts-critic";
  const field = recheck ? "ts_ts-critic_recheck" : "rebuttal";
  const other = recheck ? "rebuttal" : "ts_ts-critic_recheck";
  if (Object.hasOwn(report, other)) throw new Error(`Unexpected ${other} for ${report.role}`);
  if (!Object.hasOwn(report, field) && task?.mode !== "rebuttal") return;
  if (task && task.mode !== "rebuttal") throw new Error(`Unexpected ${field} outside rebuttal mode`);
  const rows = report[field];
  if (!Array.isArray(rows) || !rows.length || (task && (!strings(task.blockers) ||
      rows.length !== task.blockers.length || new Set(task.blockers).size !== task.blockers.length))) {
    throw new Error("Expected one rebuttal per blocker");
  }
  const seen = new Set();
  for (const row of rows) {
    if (!text(row?.issue) || seen.has(row.issue) || (task && !task.blockers.includes(row.issue))) {
      throw new Error("Rebuttal skipped a blocker or repeated an issue");
    }
    seen.add(row.issue);
    if (recheck) {
      const changes = requiredChanges(row.required_next_change);
      if (!["accept", "partial_accept", "reject"].includes(row.verdict) || !text(row.reason) ||
          !strings(row.remaining_gap) || !strings(changes) ||
          row.stop_signal !== report.stop_go?.signal ||
          row.remaining_action_count !== report.stop_go?.remaining_action_count ||
          !["keep", "back_to_in_progress", "back_to_todo", "add_followup"].includes(row.todo_action) ||
          typeof row.unblocked !== "boolean" || (row.verdict === "reject" && (row.unblocked || row.todo_action === "keep")) ||
          (row.stop_signal === "allow-stop" && (row.verdict !== "accept" || row.todo_action !== "keep" ||
            !row.unblocked || row.remaining_gap.length || changes.length))) {
        throw new Error("Invalid rebuttal recheck");
      }
    } else if (![true, false, "partial"].includes(row.accepted) || !strings(row.current_evidence) ||
        !strings(row.fix_plan) || !strings(row.missing_evidence) ||
        !["unresolved", "partial", "resolved"].includes(row.status) ||
        typeof row.remaining_blocker !== "string" || !text(row.request_recheck) ||
        (row.status === "resolved" ? !row.current_evidence.length : !text(row.remaining_blocker)) ||
        (report.role === "c-critic" && report.stop_go?.signal === "allow-stop" &&
          (row.status !== "resolved" || row.missing_evidence.length || text(row.remaining_blocker)))) {
      throw new Error("Invalid rebuttal response");
    }
  }
}

function checkReport(report, task) {
  if (!["done", "partial", "blocked"].includes(report.status)) {
    throw new Error("Invalid reportback status");
  }
  for (const field of ["completed_work", "remaining_gaps", "new_risks", "rule_or_protocol_updates",
    "follow_up_actions", "self_critique", "evidence"]) {
    if (!strings(report[field])) throw new Error(`Invalid reportback field: ${field}`);
  }
  for (const field of ["positive", "negative", "relation", "trace_events"]) {
    if (!strings(report.memory_updates?.[field])) throw new Error(`Invalid memory_updates.${field}`);
  }
  for (const field of ["suggested_next_step", "suggested_next_agent", "why_not_stop"]) {
    if (!text(report[field])) throw new Error(`Missing reportback field: ${field}`);
  }
  if (!report.self_critique.length || typeof report.can_self_continue !== "boolean" ||
      (report.follow_up_actions.length && !report.can_self_continue)) {
    throw new Error("Incomplete self-critique or inconsistent follow-up actions");
  }
  if ((report.amendments !== undefined && !strings(report.amendments)) ||
      (task && JSON.stringify(report.amendments ?? []) !== JSON.stringify(task.amendments ?? []))) {
    throw new Error("Reportback omitted or changed an amendment");
  }
  if (report.status === "done" && (!report.completed_work.length || !report.evidence.length)) {
    throw new Error("Completed reportback needs work and evidence");
  }
  for (const item of report.evidence) {
    const path = realpathSync(item);
    const scoped = relative(realpathSync(process.cwd()), path);
    if (isAbsolute(item) || isAbsolute(scoped) || scoped.split(sep)[0] === ".." ||
        !statSync(path).isFile()) throw new Error("Expected a project-relative evidence file");
  }
  checkRebuttal(report, task);
  if (["ts-critic", "c-critic"].includes(report.role)) checkGate(report, task);
}

export function validateReport(report, task) {
  if (!report || !text(task?.task_id) || !text(task.role) || report.task_id !== task.task_id || report.role !== task.role) {
    throw new Error("Reportback task or role mismatch");
  }
  checkReport(report, task);
  return report;
}

function objections(report) {
  const issues = [...report.blockers, ...report.remaining_gaps, ...report.follow_up_actions];
  for (const row of report.rebuttal ?? []) {
    if (row.status === "resolved" && !text(row.remaining_blocker) && !row.missing_evidence.length) continue;
    issues.push(row.issue);
    if (text(row.remaining_blocker)) issues.push(row.remaining_blocker);
    issues.push(...row.missing_evidence);
  }
  for (const row of report["ts_ts-critic_recheck"] ?? []) {
    const changes = requiredChanges(row.required_next_change);
    if (row.verdict === "accept" && row.unblocked && row.todo_action === "keep" &&
        !row.remaining_gap.length && !changes.length) continue;
    issues.push(row.issue, ...row.remaining_gap, ...changes);
  }
  return { role: report.role, next_required_action: report.stop_go.next_required_action, blockers: [...new Set(issues)] };
}

export function review(ts, cold) {
  if (ts.role !== "ts-critic" || cold.role !== "c-critic" || !text(ts.task_id) || ts.task_id !== cold.task_id ||
      JSON.stringify(ts.amendments ?? []) !== JSON.stringify(cold.amendments ?? [])) {
    throw new Error("Two independent critics must review the same task");
  }
  checkReport(ts);
  checkReport(cold);
  const result = cold.stop_go.signal === "allow-stop" && ts.stop_go.signal !== "allow-stop" ? ts : cold;
  const outcome = { decision: result.stop_go.signal, role: result.role, gate: result.stop_go };
  if (outcome.decision === "allow-stop") return outcome;
  const sources = [cold, ts].map(objections).filter(source => source.blockers.length);
  if (sources.length) {
    outcome.handoff = { blockers: [...new Set(sources.flatMap(source => source.blockers))], sources };
    if (sources.some(source => source.role === "c-critic")) outcome.handoff.restart_role = "requirements-analyst";
  }
  return outcome;
}
