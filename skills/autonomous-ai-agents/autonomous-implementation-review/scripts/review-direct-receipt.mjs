import { quotaFrames } from "./review-stream-audit.mjs";
import { stageConfig } from "./review-direct-adapters.mjs";
import { claudeReadTurnBytes, packetBytes, packetIdentity } from "./run-implementer.mjs";
export { packetBytes, packetIdentity };
import path from "node:path";
import { legacyReviewIdentity } from "./worker-handoff.mjs";
import { acceptConvergenceReview, convergencePacket } from "./orchestration-core.mjs";
import { nativeOutputReasons, directAdapter, invocation, packetContent, secondConfig, verifyAgyCommandDenial, staticAgyArgv } from "./review-direct-adapters.mjs";
import { digest, equal, fields, hash, jsonBytes, need, parseStrictJson, relative, text, utf8, uuid } from "./review-inputs.mjs";
import { citationPacket, citationPostimage } from "./review-direct-worktree.mjs";
import { auditClaudeStream, boundModel, evidenceForReport, jsonl, reviewAnswer, safeReport } from "./review-direct-supervisor.mjs";
import { directRuntime, mixedReviewerExecution, packetConcurrency } from "./review-preflight.mjs";
import { beginReceipt, clean, endReceipt, groundedFinding, packetAnchors, planningRubric, reviewPrompt } from "./review-schemas.mjs";
export { sanitizeNative } from "./review-direct-supervisor.mjs";
export { classifyNativeOutputError, nativeOutputReasons } from "./review-direct-adapters.mjs";
export { reviewPrompt, validateExportHostPaths } from "./review-schemas.mjs";

// Only errors emitted by the receipt frame parser qualify for a framing retry.
// Proof, process, binding, JSON and coverage failures must never be retried as
// framing failures, even when their diagnostic happens to contain that word.

export function admitDirectReceipt(request, context, report, index, reference, packet, options) {
  return admitReceipt(request, context, report, index, reference, packet, options);
}

export function directPacketPrompt(request, context, prepared, index, session, settings, maxBudgetUsd, proofLevel,
  legacyCitations = false, legacyPlanning = false) {
  const { manifest, files } = prepared;
  need(request.diffProtocol === manifest.diffProtocol, "Diff protocol mismatch");
  if (request.diffProtocol) {
    const packet = manifest.packets[index];
    packetAnchors(request, packet, index);
    const prefix = `diff/packet-${index + 1}`;
    const local = packet.grounding.reviewLocal;
    const patch = files.get(prefix + ".patch");
    const metadata = files.get(prefix + ".json");
    const conventions = files.get("diff/review-local.md");
    need(manifest.requestSha256 === hash(jsonBytes(request)) &&
      Buffer.isBuffer(metadata) && metadata.equals(jsonBytes(packet.grounding)) &&
      Buffer.isBuffer(patch) && hash(patch) === packet.grounding.patchSha256 &&
      (!local || Buffer.isBuffer(conventions) && hash(conventions) === local.sha256),
    "Changed annotated packet evidence");
  }
  const adapter = directAdapter(settings, session, maxBudgetUsd, proofLevel);
  return reviewPrompt(request, context, prepared.manifest.packets[index], index, prepared.manifest.packets.length,
    "direct-cli:" + request.session, { binding: packetIdentity(prepared, index, session), assigned: "",
      citationPaths: request.snapshot?.citationPrior && prepared.manifest.packets[index].paths
        .filter((name) => {
          const file = name.slice(name.indexOf("/") + 1);
          return (legacyCitations ? name.startsWith("target/") : /^(target|base)\//.test(name) &&
            citationPostimage(prepared, file) === name) && citationPacket(prepared.manifest.packets, name) === index;
        }).map((name) => name.slice(name.indexOf("/") + 1)),
      legacyCitations, legacyPlanning,
      inline: ["inline", "file", "agy"].includes(adapter.transport) ||
        settings.client === "claude" && proofLevel === "receipt-only" });
}

const diagnosticDetailPattern = /^[a-z0-9_/:.-]{1,64}$/;

const passProcess = (process) => process.quiescent === true && process.code === 0 && process.signal === null && process.outcome === "exit";

export function verifyDirectPacket({ request, context, prepared, index, launch, stdout, runtime, maxBudgetUsd, proofLevel, reference,
  requireUpstreamProof = false, versioned = false, supplement = "", paired = false }) {
  fields(launch, ["schemaVersion", "packet", "session", "runtime", "inventorySha256", "invocationSha256", "backend", "timeoutMs",
    "before", "after", "exportBefore", "exportAfter", "copyBefore", "copyAfter", "process", "diagnostic"],
  "Direct-CLI launch", ["reservationDigest", "failureFrames", "failureEvidence", "diagnosticReason", "diagnosticDetail", "diagnosticEvidence", "canonicalCitations", "maxTurns", "planningRubric", ...(paired && runtime.client === "agy" ? ["promptSha256"] : [])]);
  need(runtime.authenticationMode === "api-key" ? digest(launch.reservationDigest) : launch.reservationDigest === undefined,
    "Paid launch lacks a reservation binding");
  need(launch.planningRubric === undefined || request.mode === "approach" && launch.planningRubric === planningRubric,
    "Invalid planning rubric");
  need(launch.canonicalCitations === undefined || versioned && launch.canonicalCitations === true, "Invalid citation path policy");
  need(launch.maxTurns === undefined || versioned && runtime.client === "claude" &&
    Number.isSafeInteger(launch.maxTurns) && launch.maxTurns > 0 && launch.maxTurns <= 128, "Invalid Claude turn bound");
  fields(launch.process, ["code", "signal", "outcome", "quiescent"], "Direct-CLI process settlement");
  const currentAgy = runtime.client === "agy" && launch.schemaVersion === 2;
  need((currentAgy || launch.schemaVersion === 1 && !(paired && runtime.client === "agy")) && launch.packet === index + 1 && uuid(launch.session) &&
    equal(launch.runtime, runtime) && launch.backend === runtime.supervisor.backend &&
    Number.isSafeInteger(launch.timeoutMs) && launch.timeoutMs >= 1 && launch.timeoutMs <= runtime.timeoutMs &&
    launch.inventorySha256 === packetIdentity(prepared, index, launch.session).inventorySha256 &&
    [true, false].includes(launch.process.quiescent) && text(launch.process.outcome), "Direct-CLI launch identity differs");
  const settings = Object.fromEntries(["client", "model", "reasoningEffort", "timeoutMs", "packetConcurrency"]
    .filter((field) => Object.hasOwn(runtime, field)).map((field) => [field, runtime[field]]));
  const files = packetBytes(prepared, index);
  const legacyCitations = launch.canonicalCitations === undefined;
  const prompt = directPacketPrompt(request, context, prepared, index, launch.session, settings, maxBudgetUsd, proofLevel,
    legacyCitations, launch.planningRubric === undefined);
  const { format, fingerprint, input } = invocation({ reservationDigest: launch.reservationDigest,
    packetVersion: launch.schemaVersion, supplement, config: { reviewer: settings, maxBudgetUsd, proofLevel,
    ...(runtime.authenticationMode ? { authentication: { mode: runtime.authenticationMode } } : {}) }, session: launch.session,
    prompt, files, cwd: "packet", promptFile: "packet-prompt.txt", environmentRootsSha256: runtime.environmentRootsSha256, maxTurns: launch.maxTurns });
  if (paired && currentAgy && launch.invocationSha256 !== null) {
    need(launch.promptSha256 === hash(Buffer.from(JSON.parse(input).message.content)), "Changed derived AgY prompt");
  }
  need(digest(runtime.environmentRootsSha256) && (launch.invocationSha256 === fingerprint ||
    launch.invocationSha256 === null && launch.diagnostic !== null && launch.process.outcome === "not-started"),
  "Retained native reviewer invocation differs");
  const quota = launch.failureEvidence !== undefined || launch.failureFrames !== undefined;
  if (quota) {
    const proof = quotaFrames(launch.failureFrames, launch, "/review");
    need(versioned && runtime.authenticationMode !== "api-key" && proof && equal(proof.failureEvidence, launch.failureEvidence) &&
      equal(proof.failureFrames, launch.failureFrames) && launch.diagnostic === "upstream-rate-limited" &&
      launch.diagnosticEvidence === undefined, "Unverified quota evidence");
  }
  if (launch.diagnostic !== null) {
    need(["integrity-failed", "preflight-failed", "invalid-native-output", "client-failed", "timeout",
      "canceled", "control-failed", "surviving-descendants", "supervisor-failed", "stdout-quota", "stderr-quota",
      "capture-quota", "upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable", "upstream-auth-failed"].includes(launch.diagnostic) &&
      (launch.diagnosticReason === undefined ||
        (launch.diagnostic === "invalid-native-output" && nativeOutputReasons.includes(launch.diagnosticReason))) &&
      (launch.diagnosticDetail === undefined ||
        (launch.diagnostic === "invalid-native-output" && !proofLevel && typeof launch.diagnosticDetail === "string" &&
          diagnosticDetailPattern.test(launch.diagnosticDetail))) &&
      stdout.length === 0, "Invalid Direct-CLI failure evidence");
    if ((quota || requireUpstreamProof) && ["upstream-rate-limited", "upstream-overloaded", "upstream-model-unavailable"].includes(launch.diagnostic)) {
      const evidence = launch.diagnosticEvidence;
      const patterns = { "upstream-rate-limited": /^upstream 429 rate limited$/i, "upstream-overloaded": /^upstream 529 overloaded$/i,
        "upstream-model-unavailable": new RegExp(`^upstream model ${runtime.model.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} unavailable$`, "i") };
      for (const observation of [launch.before, launch.after]) {
        fields(observation, ["head", "statusSha256", "contentSha256"], "failed worktree observation");
        need(/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(observation.head) &&
          digest(observation.statusSha256) && digest(observation.contentSha256) &&
          (request.mode !== "candidate" || observation.head === request.snapshot.target), "Unbound failed worktree observation");
      }
      need((quota || evidence?.schemaVersion === 1 && evidence.kind === "upstream-diagnostic" &&
        Object.keys(evidence).length === 3 && typeof evidence.message === "string" &&
        patterns[launch.diagnostic].test(evidence.message)) &&
        launch.invocationSha256 === fingerprint && launch.process.quiescent === true && launch.process.outcome === "exit" &&
        Number.isSafeInteger(launch.process.code) && launch.process.code >= (quota ? 0 : 1) && launch.process.signal === null &&
        launch.before && launch.after && equal(launch.before, launch.after) && launch.exportBefore === true &&
        launch.exportAfter === true && launch.copyBefore === true && launch.copyAfter === true, "Unproved upstream failure");
    }
    return { failure: launch.diagnostic,
      ...(launch.diagnosticReason ? { reason: launch.diagnosticReason } : {}),
      ...(launch.diagnosticDetail ? { detail: launch.diagnosticDetail } : {}) };
  }
  need(launch.diagnosticReason === undefined && launch.diagnosticDetail === undefined && launch.diagnosticEvidence === undefined, "Unexpected Direct-CLI diagnostic reason");
  for (const observation of [launch.before, launch.after]) {
    fields(observation, ["head", "statusSha256", "contentSha256"], "worktree observation");
    need(/^[a-f0-9]{40}(?:[a-f0-9]{24})?$/.test(observation.head) &&
      digest(observation.statusSha256) && digest(observation.contentSha256), "Invalid worktree identity");
  }
  need(equal(launch.before, launch.after) &&
    (!proofLevel || request.mode !== "candidate" || launch.before.head === request.snapshot.target) &&
    launch.exportBefore === true && launch.exportAfter === true &&
    launch.copyBefore === true && launch.copyAfter === true && passProcess(launch.process),
  "Unproved worktree, export, packet copy, or process settlement");
  let coverage = "receipt-only";
  let nativeSession;
  let report;
  if (format === "claude-read") {
    report = auditClaudeStream({ ...launch.process, stdout }, { ...runtime, session: launch.session, direct: true, maxBudgetUsd, proofLevel, maxTurns: launch.maxTurns },
      [...files.keys()], false, files);
    nativeSession = launch.session;
    if (proofLevel !== "receipt-only") coverage = "whole-file";
  } else {
    const events = jsonl(stdout);
    let observed;
    if (format === "text") {
      need(events.length === 1, "Ambiguous retained native report");
      fields(events[0], ["report"], "retained native report");
      observed = { answer: events[0].report, nativeSession: null };
    } else {
      observed = reviewAnswer(events, format, { cwd: "/review", session: launch.session });
      if (format === "agy-json" && runtime.authenticationMode === "native-home")
        need(uuid(observed.nativeSession), "Missing retained Antigravity conversation identifier");
      need(/^[a-zA-Z0-9_.-]{1,128}$/.test(observed.nativeSession) &&
        boundModel(observed, runtime.model), "Retained native session or model differs");
    }
    nativeSession = observed.nativeSession;
    report = safeReport(observed.answer);
    need(stdout.equals(Buffer.concat(evidenceForReport(format, { ...observed, answer: report }).map(jsonBytes))),
      "Retained native evidence differs from selected adapter");
  }
  need(proofLevel !== "whole-file-read" || coverage === "whole-file", "Missing structured whole-file proof");
  let receipt;
  try {
    receipt = admitDirectReceipt(request, context, report, index, reference, prepared.manifest.packets[index], {
      framedOnly: true, strictFrame: Boolean(proofLevel), versioned, legacyCitations, binding: packetIdentity(prepared, index, launch.session),
    });
  } catch (error) {
    if (error instanceof ReceiptFramingError) error.nativeSession = nativeSession;
    throw error;
  }
  return { coverage, nativeSession, report, receipt };
}

const findings = "Verdict: Findings";
const details = ["path", "line", "impact", "trigger", "remedy"];
const body = (value, legacyAlias = false) => need((relative(value.path) ||
  legacyAlias && typeof value.path === "string" && value.path.startsWith("/review/target/") &&
    relative(value.path.slice("/review/target/".length))) &&
  Number.isSafeInteger(value.line) && value.line > 0 &&
  ["impact", "trigger", "remedy"].every((key) => text(value[key])), "Invalid receipt finding");

export function receiptContext(request, prepared) {
  const { manifest } = prepared;
  if (request.mode === "candidate") return { target: request.snapshot.target };
  const full = convergencePacket({
    record: request.snapshot.record, inputs: request.worker.identity.inputs,
    packetHashes: { "packet-1": hash(jsonBytes({ files: manifest.files, packet: manifest.packets[0] })) },
    authorSession: request.worker.authority.authorSession, reviewerSession: request.session,
    correction: request.snapshot.correction ?? undefined,
  });
  if (request.receiptSchemaVersion === undefined) return full;
  need(request.receiptSchemaVersion === 2, "Unsupported receipt schema version");
  const exported = parseStrictJson(prepared.files.get("review-context.json"));
  need(Object.hasOwn(exported, "correction") && equal(exported.correction, request.snapshot.correction),
    "Exported correction differs from sealed request");
  const { correction, ...identity } = full.identity;
  const compact = { identity: { ...identity, receiptSchemaVersion: 2, correctionSha256: hash(jsonBytes(correction)) } };
  Object.defineProperty(compact, "fullIdentity", { value: full.identity });
  return compact;
}

export class ReceiptFramingError extends Error {
  constructor(message) {
    super(message);
    this.name = "ReceiptFramingError";
  }
}

export function admitReceipt(request, context, report, index, reference, packet,
  { framedOnly = false, strictFrame = false, binding, versioned = false, legacyCitations = false } = {}) {
  const frame = (condition, message) => {
    if (!condition && request.reviewProtocol === "incremental-v1") throw new ReceiptFramingError(message);
    need(condition, message);
  };
  let lines = (strictFrame ? report.replace(/\n$/, "") : report.trimEnd()).split("\n");
  if (binding) {
    const markers = lines.filter((line) => [beginReceipt, endReceipt].includes(line.trim()));
    frame(equal(markers, [beginReceipt, endReceipt]), "Unexpected Direct-CLI receipt markers");
  }
  const begin = lines.indexOf(beginReceipt);
  const end = lines.indexOf(endReceipt);
  if (framedOnly || begin !== -1 || end !== -1) {
    frame(begin !== -1 && begin === lines.lastIndexOf(beginReceipt) && end === lines.length - 1 &&
      end === begin + 4 && (request.reviewProtocol === "incremental-v1" ||
        !lines.slice(0, begin).some((line) => line.trimStart().startsWith("Verdict:"))),
      "Invalid native receipt framing");
    lines = lines.slice(begin + 1, end);
  }
  const [verdict, header, json, ...rest] = lines;
  frame([clean, findings].includes(verdict) && json && rest.length === 0, "Invalid native receipt framing");
  const receipt = parseStrictJson(Buffer.from(json));
  if (binding) {
    need(equal(receipt?.binding, binding), "Receipt packet inventory or session mismatch");
    delete receipt.binding;
  }
  if (request.mode === "candidate") {
    const fix = request.snapshot?.prFix;
    const localFix = request.snapshot?.localFix;
    fields(receipt, ["target", "packet", "findings", "coverageLimitations", ...(fix ? ["prFix"] : []), ...(localFix ? ["localFix"] : []),
      ...(request.snapshot?.citationPrior ? ["citationChecks"] : [])], "candidate receipt");
    if (request.snapshot?.citationPrior) {
      need(versioned && Array.isArray(receipt.citationChecks), "Invalid citation checks");
      for (const check of receipt.citationChecks) {
        fields(check, ["id", "disposition", "path", "line", "evidence", "reason"], "citation check");
        need(digest(check.id) && ["fixed", "unfounded"].includes(check.disposition) && relative(check.path) &&
          (packet.paths.includes("target/" + check.path) || !legacyCitations &&
            check.disposition === "fixed" && packet.paths.includes("base/" + check.path)) && Number.isSafeInteger(check.line) && check.line > 0 &&
          text(check.evidence) && text(check.reason), "Invalid or unsupported citation check");
      }
    }
    if (localFix) {
      fields(receipt.localFix, ["declarationSha256", "determination"], "local fix determination");
      need(receipt.localFix.declarationSha256 === request.attachments[localFix.declaration] &&
        receipt.localFix.determination === "verified", "Local fix determination is not verified");
    }
    if (fix) {
      fields(receipt.prFix, ["declarationSha256", "determination"], "PR-fix determination");
      need(receipt.prFix.declarationSha256 === request.attachments[fix.declaration] &&
        (receipt.prFix.determination === "verified" || receipt.prFix.determination === "insufficient" &&
          Array.isArray(receipt.coverageLimitations) && receipt.coverageLimitations.length > 0),
      "PR-fix scope or coverage determination is missing");
    }
    need(header === `Target: ${context.target}` && receipt.target === context.target &&
      receipt.packet === index + 1, "Candidate receipt identity mismatch");
    need(Array.isArray(receipt.findings) && Array.isArray(receipt.coverageLimitations) &&
      receipt.coverageLimitations.every(text) && (verdict === clean) === (receipt.findings.length === 0),
      "Contradictory candidate receipt");
    const anchors = packetAnchors(request, packet, index);
    const warnings = [];
    const groundingDiagnostics = [];
    for (const finding of receipt.findings) {
      fields(finding, ["severity", ...details], "candidate finding");
      body(finding, versioned && legacyCitations);
      need(["critical", "high", "medium", "low"].includes(finding.severity), "Invalid finding severity");
      const gitFile = ["base/", "target/"].some((prefix) => packet.paths.includes(prefix + finding.path));
      const assignedAttachment = versioned && !legacyCitations && packet.paths.includes(finding.path) &&
        (finding.path === "review-context.json" || finding.path.startsWith("context/"));
      // Findings about assigned export attachments still block this review, but
      // they never enter the carryover ledger, which requires a Git preimage.
      if (!gitFile && !assignedAttachment) {
        need(versioned, "Finding outside assigned diff files");
        const note = { kind: "out-of-packet", packet: index + 1, finding };
        warnings.push({ ...note, id: hash(jsonBytes(note)) });
      } else if (anchors && gitFile && !groundedFinding(anchors, finding)) {
        const note = { kind: "ungrounded-line", packet: index + 1, finding };
        groundingDiagnostics.push({ ...note, id: hash(jsonBytes(note)) });
      }
    }
    const gaps = [...warnings, ...groundingDiagnostics];
    if (gaps.length) return { ...receipt, verdict,
      ...(warnings.length && { warnings }),
      ...(groundingDiagnostics.length && { groundingDiagnostics }),
      ...(request.implementerFamily && { originalFindings: receipt.findings }),
      findings: receipt.findings.filter((finding) => !gaps.some((warning) => warning.finding === finding)),
      coverageLimitations: [...receipt.coverageLimitations,
        ...gaps.map(({ kind, finding }) => `Unresolved ${kind} citation in packet ${index + 1}: ${finding.path}:${finding.line}`)] };
    return { ...receipt, verdict };
  }

  fields(receipt, ["identity", "readOnly", "reference", "verdict", "findings", "observations",
    "coverageLimitations", "ledgerChecks"], "approach receipt");
  need(header === "Policy: charter-v1" && receipt.reference === reference && receipt.verdict === verdict &&
    equal(receipt.identity, context.identity), "Approach receipt identity mismatch");
  for (const [key, disposition] of [["findings", "in-scope"], ["observations", "outside-charter"]]) {
    need(Array.isArray(receipt[key]), "Missing approach findings");
    for (const item of receipt[key]) {
      fields(item, ["id", "severity", ...details, "scopeDisposition", "clause"], "approach finding", ["regression"]);
      body(item);
      need(item.scopeDisposition === disposition && (item.regression === undefined || typeof item.regression === "boolean") &&
        packet.paths.includes("plan/" + item.path), "Invalid approach finding scope");
    }
  }
  need(Array.isArray(receipt.coverageLimitations) && Array.isArray(receipt.ledgerChecks), "Missing approach checks");
  for (const item of receipt.coverageLimitations) {
    if (item?.class === "packet-gap") fields(item, ["class", "detail"], "packet gap");
    else if (item?.class === "declared-deferral") {
      fields(item, ["class", Object.hasOwn(item, "task") ? "task" : "gate"], "declared deferral");
    } else {
      fields(item, ["class", "boundary"], "containment boundary");
      need(item.class === "containment-boundary", "Invalid limitation class");
    }
    need(Object.values(item).every(text), "Invalid limitation value");
  }
  for (const item of receipt.ledgerChecks) {
    const extra = item?.status !== "resolved" ? [] : ["disposition", "evidence",
      item.disposition === "applied" ? "reReviewReference" : "reason"];
    fields(item, ["id", "status", ...extra], "ledger check");
    need(Object.values(item).every(text), "Invalid ledger check value");
  }
  const full = request.receiptSchemaVersion === 2 ? context.fullIdentity : null;
  if (request.receiptSchemaVersion === 2) need(full && !Object.hasOwn(receipt.identity, "correction") &&
    receipt.identity.receiptSchemaVersion === 2 && receipt.identity.correctionSha256 === hash(jsonBytes(full.correction)) &&
    equal(full.correction, request.snapshot.correction), "Compact correction binding differs");
  else need(!Object.hasOwn(receipt.identity, "correctionSha256") && !Object.hasOwn(receipt.identity, "receiptSchemaVersion"),
    "Mixed receipt schema");
  const admission = acceptConvergenceReview({ record: request.snapshot.record,
    packet: full ? { identity: full } : context, review: full ? { ...receipt, identity: full } : receipt,
    currentInputs: request.worker.identity.inputs, currentPacketHashes: context.identity.packetHashes, recordIntegrityVerified: true });
  return { receipt, admission };
}

export function candidateResult(expected, runtime, attempts, files, describe) {
  const coverageLimitations = attempts.flatMap((item) => item.coverageLimitations);
  const findings = attempts.flatMap((item) => item.findings);
  const completed = coverageLimitations.length === 0 || findings.length > 0;
  const status = completed ? "completed" : "blocked";
  const completion = { kind: "exit", code: 0, signal: null };
  const native = files["native.txt"];
  files["report.md"] = completed ? native : Buffer.from("Candidate coverage is incomplete. See native.txt.\n");
  files["lifecycle.jsonl"] = Buffer.from([{ event: "launch" }, { event: "terminal", status, completion }]
    .map((event) => JSON.stringify({ schemaVersion: 1, attempt: expected.request.identity.attempt, session: runtime.session, ...event }))
    .join("\n") + "\n");
  return {
    schemaVersion: 1, identity: expected.request.identity, requestSha256: expected.requestSha256, runtime, status,
    verdict: !completed ? "unavailable" : findings.length ? "findings" : "no_findings",
    nativeVerdict: !completed ? null : findings.length ? "Verdict: Findings" : clean,
    findings: completed ? findings : [], coverageLimitations, completion, outputs: {},
    report: describe("report.md", files["report.md"]), reportKind: completed ? "native" : "adapter-diagnostic",
    nativeReport: completed ? describe("native.txt", native) : null,
    evidence: Object.keys(files).filter((name) => name !== "report.md").map((name) => describe(name, files[name])),
  };
}

export const describeFile = (directory, name, bytes) => ({ path: path.join(directory, name), sha256: hash(bytes), bytes: bytes.length });

export function legacyReviewStatus(directory, expect, identity, count, outcome, resultBytes, requestBytes) {
  return {
    schemaVersion: 1, ...identity, requestSha256: expect.requestSha256, exportSha256: expect.exportSha256,
    configurationSha256: expect.configurationSha256, model: expect.model, phase: outcome.observed.phase, count,
    ...outcome.rubric,
    ...(packetConcurrency(expect.packetConcurrency) > 1 ?
      { packetConcurrency: expect.packetConcurrency, schedule: outcome.observed.schedule } : {}),
    ...(outcome.observed.rejection ? { rejection: outcome.observed.rejection } : {}),
    ...(outcome.observed.upstream.length ? { upstream: outcome.observed.upstream } : {}),
    sessions: outcome.observed.sessions, captures: outcome.observed.captures, deliveryAccepted: false,
    files: [...Object.entries(outcome.files), ["request.md", requestBytes], ["result.json", resultBytes]]
      .map(([name, bytes]) => describeFile(directory, name, bytes)),
  };
}

export function directReviewArtifacts({ directory, request, expect, pairedReservation, launches, schedule, captures, diagnostics,
  observations, phase, failure, sessions, citations, requestBytes, bound }) {
  const { proofLevel } = expect;
  const complete = phase === "complete";
  const wholeFile = complete && observations.every((item) => item.coverage === "whole-file");
  const coverage = proofLevel === "receipt-only" ? (complete ? "receipt-only" : null) :
    wholeFile ? "whole-file" : proofLevel ? null : "receipt-only";
  const proof = proofLevel ? { proofLevel, proofComplete: complete && (proofLevel === "receipt-only" || wholeFile) } : {};
  const native = Buffer.from(observations.flatMap((item) => item?.report ? [item.report.trimEnd()] : []).join("\n\n") +
    (observations.some((item) => item?.report) ? "\n" : ""));
  const runtime = directRuntime(expect, request.session, observations);
  const reviewerExecution = mixedReviewerExecution(observations);
  const record = { schemaVersion: 2, transport: "direct-cli", requestSha256: expect.requestSha256,
    exportSha256: expect.exportSha256, configurationSha256: expect.configurationSha256, ...proof, launches, schedule, captures,
    ...((expect.secondOpinionRuntime || expect.apiKeyFailover || expect.runtime.client === "claude" && expect.fallbackRuntime) && { pairedReservation }) };
  const files = { "launch.json": jsonBytes(record),
    "stdout.jsonl": Buffer.concat(captures.map(jsonBytes)), "stderr.log": Buffer.concat(diagnostics.map(jsonBytes)) };
  const describe = (name, bytes) => describeFile(directory, name, bytes);
  let handoff;
  let approach;
  let result;
  if (phase === "complete" && request.mode === "candidate") {
    files["native.txt"] = native;
    files["receipt.json"] = jsonBytes({ coverage, ...proof, packets: observations.map((item) => item.receipt),
      ...(expect.secondOpinionRuntime && { schemaVersion: 2, candidate: request.snapshot.target,
        exportSha256: expect.exportSha256, requestSha256: expect.requestSha256,
        scopeSha256: pairedReservation.scopeSha256, implementerFamily: request.implementerFamily, pairs: observations.map(item => item.pair) }),
      ...(expect.fallbackRuntime || expect.apiKeyFailover ? { reviewers: observations.map((item) => item.reviewer) } : {}) });
    const review = observations.map(({ receipt, coverage: packetCoverage }) => packetCoverage === "whole-file" || proofLevel === "receipt-only" ? receipt :
      { ...receipt, coverageLimitations: [...receipt.coverageLimitations, "Receipt-only packet has no independent whole-file coverage"] });
    if (citations.limitations.length) review[0] = { ...review[0],
      coverageLimitations: [...review[0].coverageLimitations, ...citations.limitations] };
    handoff = candidateResult(bound, runtime, review, files, describe);
    result = handoff;
  } else {
    files["report.md"] = native;
    if (phase === "complete") {
      const accepted = observations[0].receipt;
      if (wholeFile || proofLevel === "receipt-only") {
        approach = accepted.admission;
        if (proofLevel && approach.action === "freeze-ready" &&
            (accepted.receipt.coverageLimitations.some(({ class: kind }) => !["declared-deferral", "containment-boundary"].includes(kind)) || approach.record.ledger.some(({ scope, status }) =>
              scope === "in-scope" && status === "open"))) approach = { ...approach, action: "blocked" };
      }
      files["receipt.json"] = jsonBytes({ coverage, ...proof, packets: [accepted.receipt] });
      result = { schemaVersion: 2, mode: "approach", phase, coverage, ...proof, native: accepted.receipt,
        approachAction: approach?.action ?? null, report: describe("report.md", native) };
    } else {
      result = { schemaVersion: 2, mode: request.mode, phase, ...(failure?.rejection ? { rejection: failure.rejection } : {}),
        report: describe("report.md", native) };
    }
  }
  const status = (resultBytes) => jsonBytes({ schemaVersion: 2, transport: "direct-cli", requestSha256: expect.requestSha256,
    configurationSha256: expect.configurationSha256, exportSha256: expect.exportSha256, phase, sessions, coverage, ...proof,
    ...(failure?.rejection ? { rejection: failure.rejection } : {}),
    deliveryAccepted: false,
    files: [...Object.entries(files), ["request.md", requestBytes], ["result.json", resultBytes]]
      .map(([name, bytes]) => describe(name, bytes)) });
  return { coverage, proof, runtime, reviewerExecution, handoff, approach, result, files, status };
}

export const secondOpinionTemplate = Object.freeze({
  version: 1, delimiter: "\n\nPrimary review data:\n", serializer: "jsonBytes",
});

export function primarySupplement(receipt) {
  return secondOpinionTemplate.delimiter + utf8(jsonBytes({
    primaryReceiptSha256: hash(jsonBytes(receipt)), findings: receipt.originalFindings ?? receipt.findings,
  }));
}

export function mergePacketReviews(index, primary, second, launch, expect) {
  const stages = [primary, second].map(({ receipt }, ordinal) => ({
    stage: ordinal + 1, session: ordinal ? launch.secondOpinion.session : launch.session,
    runtime: ordinal ? expect.secondOpinionRuntime : expect.runtime,
    receiptSha256: hash(jsonBytes(receipt)), receipt,
  }));
  const findings = stages.flatMap(({ receipt, stage }) => (receipt.originalFindings ?? receipt.findings).map((finding, i) =>
    ({ packet: index + 1, stage, ordinal: i + 1, finding })));
  const warnings = stages.flatMap(({ receipt }) => receipt.warnings ?? []);
  const groundingDiagnostics = stages.flatMap(({ receipt }) => receipt.groundingDiagnostics ?? []);
  const merged = {
    target: primary.receipt.target, packet: index + 1,
    verdict: stages.some(stage => stage.receipt.verdict === "Verdict: Findings") ? "Verdict: Findings" : clean,
    findings: stages.flatMap(stage => stage.receipt.findings),
    coverageLimitations: stages.flatMap(stage => stage.receipt.coverageLimitations),
    ...(warnings.length && { warnings }),
    ...(groundingDiagnostics.length && { groundingDiagnostics }),
  };
  return {
    ...primary, receipt: merged,
    report: primary.report.trimEnd() + "\n\n" + second.report,
    pair: { packet: index + 1, stages, findings },
  };
}

export function checkPacketInputs(request, prepared, config, limits) {
  const context = receiptContext(request, prepared);
  const { maxBudgetUsd, proofLevel, reviewer: primary, fallbackReviewer } = config;
  const { session } = request;
  const reviewers = [primary];
  if (config.secondOpinionReviewer) reviewers.push(config.secondOpinionReviewer.reviewer);
  if (fallbackReviewer) reviewers.push(config.client === "claude" ?
    stageConfig(config, fallbackReviewer).reviewer : { ...primary, ...fallbackReviewer });
  for (const [ordinal, reviewer] of reviewers.entries()) {
    const options = ordinal && fallbackReviewer && config.client === "claude" ? stageConfig(config, fallbackReviewer) :
      ordinal && config.secondOpinionReviewer ? secondConfig(config) : { ...config, ...reviewer, reviewer };
    for (const [index] of prepared.manifest.packets.entries()) {
      const prompt = directPacketPrompt(request, context, prepared, index, session, reviewer, maxBudgetUsd, proofLevel);
      const files = packetBytes(prepared, index);
      const command = invocation({ config: options, session, prompt, files, cwd: "packet", promptFile: "packet-prompt.txt" });
      if (!limits) continue;
      checkCommandLimit(command, limits[ordinal], reviewer, session, maxBudgetUsd, proofLevel, files, prompt);
    }
  }
}

export function checkCommandLimit(command, limit, reviewer, session, maxBudgetUsd, proofLevel, files, prompt) {
  const { maxInputTokens, maxOutputTokens, maxRequests, overheadTokens, tokensPerByte } = limit;
  const input = command.input || (command.attachment ? command.attachment + "Review the supplied packet and follow its output contract." : prompt);
  const claudeRead = reviewer.client === "claude" && proofLevel !== "receipt-only";
  const argumentRead = directAdapter(reviewer, session, maxBudgetUsd, proofLevel).transport === "argument";
  const fileBytes = argumentRead ? Buffer.byteLength(JSON.stringify([...files].map(([name, bytes]) =>
    [name, utf8(bytes)]))) : 0;
  // Prior requests can each read the packet in parallel. The last request
  // can carry every prior Read result and the earlier assistant output.
  const priorTurns = claudeRead ? Math.min(128, maxRequests) - 1 : 0;
  const readContext = claudeRead ? priorTurns * (claudeReadTurnBytes(files) * tokensPerByte + maxOutputTokens) : 0;
  const required = overheadTokens + (Buffer.byteLength(input) + fileBytes) * tokensPerByte + readContext;
  need(Number.isSafeInteger(required) && required <= maxInputTokens, "Packet input exceeds the qualified invocation token cap");
  need(!claudeRead || files.size === 0 || priorTurns >= 1, "Qualified invocation token cap allows no Read round trip");
}

export function verifyStaticStages(request, expect, prepared, paths = []) {
  const { runtime, secondOpinionRuntime, staticAgyQualifications: records } = expect;
  if (!secondOpinionRuntime) return;
  const stages = [runtime, secondOpinionRuntime];
  const count = stages.filter(item => item.client === "agy").length;
  need(!count ? records === undefined : Array.isArray(records) && records.length === count,
    "Expected exact static AgY stage inventory");
  const sessions = new Set([request.worker.identity.implementerSession, request.worker.authority.authorSession,
    request.worker.authority.orchestrator]);
  let ordinal = 0;
  for (const [index, stage] of stages.entries()) {
    if (stage.client !== "agy") continue;
    const record = records[ordinal++];
    fields(record, ["stage", "configurationSha256", "runtimeSha256", "qualification", "sessions",
      ...(index ? ["secondOpinionTemplate"] : [])], "static AgY stage");
    need(record.stage === index + 1 && record.configurationSha256 === expect.configurationSha256 &&
      record.runtimeSha256 === hash(jsonBytes(stage)) && (!index || equal(record.secondOpinionTemplate, secondOpinionTemplate)),
    "Static AgY stage or template differs");
    need(Array.isArray(record.sessions) && record.sessions.length === prepared.manifest.packets.length,
      "Missing static AgY packet sessions");
    for (const [packet, session] of record.sessions.entries()) {
      need(uuid(session) && !sessions.has(session) && (session === request.session) === (!index && !packet),
        "Invalid static AgY session");
      sessions.add(session);
    }
    const { client, model, reasoningEffort, timeoutMs, packetConcurrency } = stage;
    const config = { reviewer: { client, model, timeoutMs, packetConcurrency,
      ...(reasoningEffort && { reasoningEffort }) }, proofLevel: expect.proofLevel,
      authentication: stage.authenticationMode && { mode: stage.authenticationMode } };
    checkStaticAgyPackets({ request, prepared, config, sessions: record.sessions,
      qualification: record.qualification, offline: !paths[index], ...paths[index] });
  }
}

export function checkStaticAgyPackets({ request, prepared, config, executable, settings, qualification, sessions, offline = false }) {
  const context = receiptContext(request, prepared);
  const { packets, ...denial } = qualification;
  need(Array.isArray(packets) && packets.length === prepared.manifest.packets.length,
    "Static AgY qualification does not cover the exact packet inventory");
  for (const [index, packet] of packets.entries()) {
    const instructions = directPacketPrompt(request, context, prepared, index, sessions?.[index] ?? request.session,
      config.reviewer, config.maxBudgetUsd, config.proofLevel);
    const prompt = packetContent(instructions, packetBytes(prepared, index));
    if (!offline) staticAgyArgv({ config, executable, settings, prompt, qualification: { ...denial, promptSha256: packet } });
    else {
      const { maxCommandLine, ...proof } = denial;
      need(Number.isSafeInteger(maxCommandLine) && maxCommandLine > 0 && hash(Buffer.from(prompt)) === packet,
        "Static AgY prompt approval differs");
      verifyAgyCommandDenial(config, proof);
    }
  }
}

// Keep retired versions here so retained Hermes and Pi launches replay unchanged.
const legacyPlanningRubrics = new Set(["lenses-v1"]);

export function legacyReviewArtifacts(directory, request, expect, expected, observed, retainedStatus) {
  const { phase, runtime, native, receipts, sessions, rejection } = observed;
  const { mode } = request;
  const { requestSha256, exportSha256, configurationSha256 } = expect;
  const bound = { schemaVersion: 1, ...legacyReviewIdentity(expect), requestSha256 };
  const files = {};
  const describe = (name, bytes) => describeFile(directory, name, bytes);
  const marker = retainedStatus ? retainedStatus.planningRubric : mode === "approach" ? planningRubric : undefined;
  need(marker === undefined || mode === "approach" && legacyPlanningRubrics.has(marker), "Invalid planning rubric");
  const rubric = marker === undefined ? {} : { planningRubric: marker };
  if (expect.osDriver || rubric.planningRubric) {
    files["launch.json"] = jsonBytes({ ...bound, runtime, exportSha256, sessions, ...rubric });
  }
  if (expect.osDriver && phase === "complete") {
    files["receipt.json"] = jsonBytes({ ...bound, configurationSha256, exportSha256, packets: receipts });
  }
  let result;
  let handoff = null;
  if (mode === "candidate" && phase === "complete") {
    files["native.txt"] = native;
    result = handoff = candidateResult(expected, runtime, receipts, files, describe);
  } else {
    files["report.md"] = native;
    result = { ...bound, mode, phase,
      ...(mode === "approach" ? { native: receipts[0]?.receipt ?? null, approachAction: receipts[0]?.admission.action ?? null }
        : rejection ? { rejection } : { native: null, approachAction: null }),
      report: describe("report.md", native) };
  }
  const resultBytes = handoff ? null : jsonBytes(result);
  return { files, observed, result, handoff, resultBytes, rubric };
}
