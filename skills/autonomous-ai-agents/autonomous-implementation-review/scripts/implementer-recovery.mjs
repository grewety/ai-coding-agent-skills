import { lstat } from "node:fs/promises";
import path from "node:path";
import { effectiveRole } from "./implementer-bindings.mjs";
import { privateDirectory, readState, slotPath, writeState } from "./implementer-state.mjs";
import { checkoutIdentity, checkoutStatus, gitState, privateCheckoutIdentity } from "./worker-runtime-policy.mjs";
import { coreSupervisorState, operationProcess, supervisorState } from "./implementer-supervisor.mjs";
import { describeFile } from "./review-direct-receipt.mjs";
import { digest, equal, hash, jsonBytes, need, parseStrictJson, plain, relative, utf8 } from "./review-inputs.mjs";
import { captureLimit, publishResult, readClosed, readHandoff, requestBytes } from "./worker-handoff.mjs";

export function supervisorBinding(launch) {
  return { claimId: launch.claimId, attempt: launch.attempt, nonce: launch.nonce, requestSha256: launch.requestSha256 };
}

export async function currentAttempt(directory, launch) {
  const core = launch.windowsCore ?? launch.posixCore;
  if (core) return coreSupervisorState(directory, supervisorBinding(launch), core);
  const state = await supervisorState(directory, supervisorBinding(launch));
  if (state.settlement) return { phase: state.settlement.result.quiescent ? "settled" : "unknown", state };
  if (!state.supervisor || !state.worker) return { phase: "unproved-launch", state };
  const [supervisor, worker] = await Promise.all([operationProcess(state.supervisor.process), operationProcess(state.worker.process)]);
  if (supervisor !== "active" || worker === "unverified" || worker === "reused-pid") return { phase: "unknown", state };
  if (worker === "absent" || worker === "settled-process") return { phase: "settling", state };
  return { phase: state.wait && !state.resumed ? "operator-input" : state.delivered ? "running" : "armed", state };
}

// A timeout has no successful native report. Its only reusable progress comes
// from a protected pre-launch snapshot and the sealed, quiescent checkout delta.
export async function verifyTimeoutContinuation({ request, grant, roles, registry, history, previousDir,
  latest, settlement, publication, released, control }) {
  const { state } = settlement;
  need(roles.attemptPolicy === true && latest.attemptPolicy === true && latest.task === request.identity.task &&
    state.settlement.result.outcome === "timeout" && state.delivered && (!state.wait || state.resumed) &&
    publication.reason === "timeout" && publication.status === "stopped" &&
    !history.some((launch) => launch.transition === "supervisor-timeout"),
  "Original supervisor timeout is unverified or the timeout continuation was consumed");
  need(roles.goalFirstTimeoutMs === latest.hostTimeoutMs && (!grant.commits || latest.commits === true) &&
    equal(roles.physicalSlot, latest.slot) && equal(roles.profileIds.slice(0, 3), latest.reservation.profiles.map(({ id }) => id)),
  "Timeout continuation changed the held host deadline, commit authority or physical role identity");
  const usedCorrections = history.filter(({ transition }) =>
    ["review-correction", "native-turn-cap", "supervisor-timeout"].includes(transition)).length;
  need(usedCorrections < grant.limits.corrections, "Timeout continuation correction budget exhausted");
  const retired = slotPath(registry, latest.slot) + "-retired-" + latest.claimId + "-" + latest.attempt;
  need(equal(await readState(retired, "reservation.json"), latest.reservation) &&
    (await readState(retired, "released.json")).proofSha256 === released.releaseSha256 &&
    digest(released.releaseSha256), "Original physical role reservation release differs");
  const raw = await readClosed(path.join(latest.evidence, "request.md"), undefined, true);
  const original = parseStrictJson(raw.subarray(Buffer.byteLength("# Worker request\n\n```json\n"), -Buffer.byteLength("\n```\n")));
  need(raw.equals(requestBytes(original)) && hash(raw) === latest.requestSha256, "Original timeout request changed");
  const boundary = ({ identity, authority, evidenceRoots, ...body }) => ({
    ...body, identity: { ...identity, attempt: null, predecessor: null },
    authority: { ...authority, executionReference: null },
  });
  need(equal(boundary(original), boundary(request)), "Timeout continuation changed the approved outcome or scope");
  const { result } = await readHandoff({ expected: { directory: latest.evidence, request: original,
    requestSha256: latest.requestSha256 }, runtime: publication.runtime });
  need(result.status === "stopped" && equal(result.coverageLimitations, ["timeout"]) &&
    result.runtime.session === state.session?.session, "Timeout handoff does not identify the original session");
  const progress = await readState(previousDir, "timeout-progress.json");
  const baseline = await readState(previousDir, "baseline-outputs.json");
  const git = await readState(previousDir, "git-state.json");
  const outputs = await verifyPostWorker(request, grant, git, { includeModes: true });
  need(control.verifiedProgress === true && control.progressSha256 === hash(jsonBytes(progress)) &&
    progress.head === grant.head && progress.settlementSha256 === publication.settlementSha256 &&
    equal(progress.before, baseline) && !equal(progress.before, progress.after) &&
    equal(progress.after, outputs) && equal(result.outputs, outputHashes(outputs)),
  "Timeout continuation has missing, stale or out-of-scope progress");
  return { previousAttempt: latest.attempt, settlementSha256: publication.settlementSha256,
    progressSha256: control.progressSha256, priorElapsedMs: state.settlement.elapsedMs, correctionsUsed: usedCorrections + 1,
    originalSession: state.session.session, outputs };
}

const outputHashes = (entries) => Object.fromEntries(Object.entries(entries).map(([name, output]) => [name, output?.sha256 ?? null]));

export async function handoffFor(context, state) {
  const { entry, launch, grant, roles, attemptDirectory } = context;
  const { request } = entry;
  const directory = request.evidenceRoots[0];
  await privateDirectory(directory);
  const captured = captureObservation(state, grant.limits);
  const role = roles.pair.implementer;
  const agy = role.client === "agy";
  const native = agy ? auditAgyCapture(state, captured, { workspace: launch.workspace, model: role.model }) :
    auditCodexCapture(state, captured, grant.limits);
  const { session } = state.session ?? {};
  // No native session, no portable handoff. Keep raw captures in the original settlement.
  if (!session || [request.authority.authorSession, request.authority.orchestrator, roles.pair.reviewer.session,
    launch.timeoutContinuation?.originalSession].includes(session)) {
    return { phase: "blocked", reason: "missing-or-conflicting-native-session", supervisor: captured.outcome, quiescent: true };
  }
  effectiveRole(roles.pair.reviewer, "reviewer", request, { implementer: session, implementerModel: roles.pair.implementer.model }, roles);
  const runtime = effectiveRole(roles.pair.implementer, "implementer", request, session, roles);
  const expected = { directory, request, requestSha256: hash(requestBytes(request)) };
  const settlementSha256 = hash(jsonBytes(state.settlement));
  const persisted = await readState(attemptDirectory, "publication.json", true);
  if (persisted) {
    need(persisted.settlementSha256 === settlementSha256 && equal(persisted.runtime, runtime), "Original publication identity differs");
    const { result } = await readHandoff({ expected, runtime });
    need(persisted.status === result.status && persisted.resultSha256 === hash(await readClosed(path.join(directory, "result.json"), undefined, true)),
      "Retained result differs from original publication");
    return { phase: result.status, reason: persisted.reason, result, settlementSha256, quiescent: true };
  }
  const git = await readState(attemptDirectory, "git-state.json");
  const outputs = await verifyPostWorker(request, grant, git, { verifyPhysicalRoot: agy || Boolean(launch.windowsCore ?? launch.posixCore) });
  const { status, reason } = native;
  if (!agy && launch.attemptPolicy === true && reason === "timeout" && state.delivered && (!state.wait || state.resumed)) {
    const before = await readState(attemptDirectory, "baseline-outputs.json");
    const after = await verifyPostWorker(request, grant, git, { includeModes: true });
    need(equal(outputs, outputHashes(after)), "Checkout changed while sealing timeout progress");
    if (!equal(before, after)) {
      const progress = { head: grant.head, settlementSha256, before, after };
      const existing = await readState(attemptDirectory, "timeout-progress.json", true);
      if (existing) need(equal(existing, progress), "Original timeout progress changed");
      else await writeState(attemptDirectory, "timeout-progress.json", progress);
    }
  }
  const reportText = native.report === null ? null : Buffer.from(native.report + "\n");
  const report = status === "completed" ? reportText : Buffer.from(`Worker handover status: ${status} (${reason}).\n`);
  const event = (name, detail) => ({ schemaVersion: 1, attempt: launch.attempt, session, event: name, ...detail });
  const lifecycle = [
    event("launch", { worker: state.worker.process, supervisor: state.supervisor.process }),
    ...(state.delivered ? [event("working", { requestSha256: expected.requestSha256 })] : []),
    ...(state.wait ? [event("waiting", { promptKind: state.wait.kind })] : []),
    ...(state.wait && status === "completed" ? [event("resumed", { decision: "approved" })] : []),
    event("terminal", { status, completion: captured.completion,
      supervisor: { outcome: captured.outcome, quiescent: true, settlementSha256 }, turns: native.turns }),
  ];
  const files = {
    "report.md": report, "native.txt": reportText ?? Buffer.alloc(0), "stdout.jsonl": captured.stdout, "stderr.log": captured.stderr,
    "launch.json": jsonBytes({ ...launch, worker: state.worker.process, supervisor: state.supervisor.process, session }),
    "lifecycle.jsonl": Buffer.concat(lifecycle.map(jsonBytes)),
  };
  if (runtime.osDriver) {
    files["status.json"] = jsonBytes({ schemaVersion: 1, attempt: launch.attempt, status, settlementSha256 });
    files["receipt.json"] = jsonBytes({ schemaVersion: 1, attempt: launch.attempt, session,
      requestSha256: launch.requestSha256, settlementSha256, status });
  }
  const describe = (name) => describeFile(directory, name, files[name]);
  const result = {
    schemaVersion: 1, identity: request.identity, requestSha256: expected.requestSha256, runtime, status,
    verdict: status === "completed" ? "not_applicable" : "unavailable", nativeVerdict: null, findings: [],
    coverageLimitations: reason === null ? [] : [reason], outputs, completion: captured.completion,
    report: describe("report.md"), reportKind: status === "completed" ? "native" : "adapter-diagnostic",
    nativeReport: status === "completed" ? describe("native.txt") : null,
    evidence: Object.keys(files).filter((name) => name !== "report.md").map(describe),
  };
  // A controller can die after the hard-link publication and before recording that it did so.
  let alreadyPublished = true;
  try { await lstat(path.join(directory, "result.json")); }
  catch (error) { if (error.code !== "ENOENT") throw error; alreadyPublished = false; }
  if (!alreadyPublished) await publishResult({ expected, runtime, result, files });
  const admitted = await readHandoff({ expected, runtime });
  need(equal(admitted.result, result), "Late result differs from original settlement or captured files");
  const resultSha256 = hash(await readClosed(path.join(directory, "result.json"), undefined, true));
  await writeState(attemptDirectory, "publication.json", { runtime, settlementSha256, resultSha256, reason, status,
    nativeSha256: reportText ? hash(reportText) : null });
  return { phase: status, reason, result: admitted.result, settlementSha256, quiescent: true };
}

const codexStartupWarning = "Under-development features enabled: skip_host_skill_discovery. " +
  "Under-development features are incomplete and may behave unpredictably. " +
  "To suppress this warning, set `suppress_unstable_features_warning = true` in ";

function isCodexStartupWarning(event) {
  const { item } = event;
  if (Object.keys(event).length !== 2 || !plain(item) || Object.keys(item).length !== 3 ||
      item.id !== "item_0" || item.type !== "error" || typeof item.message !== "string" ||
      !item.message.startsWith(codexStartupWarning)) return false;
  // The unquoted location uses portable path characters so it cannot absorb another diagnostic.
  const suffix = item.message.slice(codexStartupWarning.length);
  const posix = /^(\/[A-Za-z0-9_.@+/-]*\/config\.toml)\.$/.exec(suffix);
  if (posix) return path.posix.normalize(posix[1]) === posix[1];
  const windows = /^([A-Za-z]:\\(?:[A-Za-z0-9_.@+-]+\\)*config\.toml)\.$/.exec(suffix);
  return windows !== null && path.win32.normalize(windows[1]) === windows[1];
}

function decode(value, limit) {
  need(typeof value === "string" && value.length <= Math.ceil(limit / 3) * 4, "Capture exceeds the admitted stream limit");
  const bytes = Buffer.from(value, "base64");
  need(bytes.length <= limit && bytes.toString("base64") === value, "Noncanonical or oversized capture");
  return bytes;
}

export function captureObservation(state, limits) {
  const outcome = state.settlement.result;
  need(outcome.quiescent && ["exit", "timeout", "stdout-quota", "stderr-quota", "surviving-descendants", "cancelled",
    "supervisor-turn-limit"].includes(outcome.outcome), "No verified worker tree quiescence or known termination");
  need((Number.isSafeInteger(outcome.code) && outcome.code >= 0 && outcome.signal === null) ||
    (outcome.code === null && /^SIG[A-Z0-9]+$/.test(outcome.signal)), "Missing actual worker exit disposition");
  return { stdout: decode(outcome.stdout, limits.stdoutBytes), stderr: decode(outcome.stderr, limits.stderrBytes),
    completion: { kind: "exit", code: outcome.code, signal: outcome.signal }, outcome: outcome.outcome };
}

export function auditCodexCapture(state, captured, limits) {
  const reduce = (status, reason, report = null, turns = 0) => ({ status, reason, report, turns });
  if (captured.outcome !== "exit") return reduce("stopped", captured.outcome);
  if (!state.delivered || !state.session) return reduce("failed", "missing-delivery-or-session");
  let events;
  try {
    need(captured.stdout.at(-1) === 10, "Partial native stream");
    const lines = utf8(captured.stdout).slice(0, -1).split("\n");
    need(lines.length <= 50000, "Too many native events");
    events = lines.map((line) => parseStrictJson(Buffer.from(line)));
  } catch { return reduce("failed", "invalid-native-stream"); }
  const threads = events.filter((item) => item?.type === "thread.started");
  if (threads.length !== 1 || events[0] !== threads[0] || threads[0].thread_id !== state.session.session) {
    return reduce("failed", "native-session-mismatch");
  }
  let open = false;
  let turns = 0;
  let report = null;
  let waiting = null;
  let terminal = null;
  for (let index = 1; index < events.length; ++index) {
    const item = events[index];
    if (!item || (item.thread_id !== undefined && item.thread_id !== state.session.session) || terminal === "failed") {
      return reduce("failed", "native-event-identity-mismatch");
    }
    switch (item.type) {
    case "turn.started":
      if (open || waiting || ++turns > limits.maxTurns) return reduce("failed", "native-turn-order-or-bound");
      open = true;
      report = null;
      terminal = null;
      break;
    case "item.completed":
      // Codex 0.171.0 emits this diagnostic before opening the first turn.
      if (index === 1 && events[index + 1]?.type === "turn.started" && isCodexStartupWarning(item)) break;
      if (!open || waiting) return reduce("failed", "native-event-outside-active-turn");
      if (item.item?.type === "agent_message" && typeof item.item.text === "string" && item.item.text.trim()) report = item.item.text;
      break;
    case "item.started":
    case "item.updated":
      if (!open || waiting) return reduce("failed", "native-event-outside-active-turn");
      break;
    case "approval.requested":
      if (!open || waiting || !state.wait || item.thread_id !== state.session.session || item.kind !== state.wait.kind ||
          item.request_id !== state.wait.request) return reduce("blocked", "unverified-native-wait");
      waiting = item.request_id;
      break;
    case "approval.resolved":
      if (waiting === null || item.thread_id !== state.session.session || waiting !== item.request_id ||
          item.decision !== "approved" || item.by !== "operator" || state.resumed?.request !== waiting) return reduce("blocked", "unresolved-native-wait");
      waiting = null;
      break;
    case "turn.completed":
      if (!open || waiting || !item.usage || !Number.isSafeInteger(item.usage.output_tokens) || item.usage.output_tokens <= 0) {
        return reduce("failed", "invalid-native-completion");
      }
      open = false;
      terminal = "completed";
      break;
    case "error":
      if (item.code === "authentication_required") return reduce("blocked", "dedicated-authentication-required");
      return reduce("failed", "native-error");
    case "turn.failed":
      if (!open || waiting) return reduce("blocked", waiting ? "unresolved-native-wait" : "invalid-native-failure");
      open = false;
      terminal = "failed";
      if (item.error?.code === "turn_limit" && turns === limits.maxTurns &&
          captured.completion.code !== 0 && captured.completion.signal === null && item === events.at(-1)) {
        return reduce("capped", "native-turn-cap", report, turns);
      }
      return reduce("failed", "native-turn-failed");
    default:
      return reduce("failed", "unsupported-native-event");
    }
  }
  if (waiting !== null || (state.wait && !events.some((item) => item.type === "approval.requested"))) {
    return reduce("blocked", "unresolved-native-wait");
  }
  if (open || terminal !== "completed" || !report || captured.completion.code !== 0 || captured.completion.signal !== null ||
      events.at(-1).type !== "turn.completed") return reduce("failed", "no-authentic-native-completion");
  return reduce("completed", null, report, turns);
}

const agyFileTools = new Set(["view_file", "view_file_outline", "view_code_item", "list_dir", "grep_search", "find_by_name",
  "write_to_file", "replace_file_content", "multi_replace_file_content"]);

export function auditAgyCapture(state, captured, { workspace, model }) {
  const reduce = (status, reason, report = null, turns = 0) => ({ status, reason, report, turns });
  if (captured.outcome !== "exit") return reduce("stopped", captured.outcome);
  if (!state.delivered || !state.session) return reduce("failed", "missing-delivery-or-session");
  try {
    need(captured.stdout.at(-1) === 10, "Partial agy stream");
    const lines = utf8(captured.stdout).slice(0, -1).split("\n");
    need(lines.length >= 3 && lines.length <= 50000, "Invalid agy native event count");
    const events = lines.map((line) => parseStrictJson(Buffer.from(line)));
    const [first] = events;
    const session = state.session.session;
    need(first.event === "init" && first.conversation_id === session && first.init?.cwd === workspace &&
      first.init.model === model && first.init.permission_mode === "strict", "agy native session, workspace, model or permission mismatch");
    const last = events.at(-1);
    need(last.event === "result" && last.result?.conversation_id === session && last.result.status === "SUCCESS" &&
      last.result.num_turns === 1 && typeof last.result.response === "string" && last.result.response.trim() &&
      !last.result.error && captured.completion.code === 0 && captured.completion.signal === null,
    "No authentic one-turn agy completion");
    let response = "";
    for (const event of events.slice(1, -1)) {
      const step = event.step_update;
      need(event.event === "step_update" && step?.conversation_id === session && ["ACTIVE", "DONE"].includes(step.state) &&
        !Object.hasOwn(step, "subagent_info"), "Unexpected agy event or session");
      if (step.step_type === "tool") {
        need(agyFileTools.has(step.tool_name) && (!step.tool_info || step.tool_info.name === step.tool_name && !step.tool_info.error),
          "Unexpected or denied agy tool");
      } else {
        need(["user_input", "agent_response", "checkpoint"].includes(step.step_type) &&
          !Object.hasOwn(step, "tool_name") && !Object.hasOwn(step, "tool_info"), "Unexpected agy step");
        if (step.step_type === "agent_response" && Object.hasOwn(step, "text_delta")) {
          need(typeof step.text_delta === "string", "Invalid agy response delta");
          response += step.text_delta;
        }
      }
    }
    need(response === last.result.response, "agy response differs from the original stream");
    return reduce("completed", null, response, 1);
  } catch (error) { return reduce("failed", error.message); }
}

export async function verifyPostWorker(request, grant, expectedGitState, { includeModes = false, verifyPhysicalRoot = false } = {}) {
  const workspace = request.identity.workspace;
  if (verifyPhysicalRoot) need(equal(await privateCheckoutIdentity(workspace), grant.checkoutIdentity), "agy workspace identity changed");
  need(equal(checkoutIdentity(workspace), { head: grant.head, branch: grant.branch }), "Worker changed Git HEAD or branch");
  need(equal(await gitState(workspace), expectedGitState), "Worker changed protected Git metadata");
  const status = checkoutStatus(workspace);
  const entries = status.split("\0").filter(Boolean);
  need(entries.length <= request.mutablePaths.length, "Post-worker output exceeds admitted paths");
  const outputs = {};
  for (const entry of entries) {
    const code = entry.slice(0, 3);
    const name = entry.slice(3);
    need([" M ", " D ", "?? "].includes(code) && relative(name) && request.mutablePaths.includes(name),
      "Post-worker staged, ignored, renamed, conflicting or out-of-scope change");
    if (code === " D ") outputs[name] = null;
    else {
      const filename = path.join(workspace, name);
      const st = await lstat(filename);
      need(st.nlink === 1 && st.isFile(), "Unsafe worker output alias");
      const sha256 = hash(await readClosed(filename, captureLimit));
      outputs[name] = includeModes ? { sha256, mode: st.mode & 0o777 } : sha256;
    }
  }
  return outputs;
}
