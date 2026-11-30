import { candidate, committedDocument, exactTree, goalSnapshot, planning, proveTaskCompletion } from "./change-guard.mjs";
import { verifyPrFixLineage, verifyRemediationEvidence } from "./pr-fix-lineage.mjs";
import { planningLayout } from "./planning-inventory.mjs";
import { readBounded, separate, sha256, stableJson, verifyGateRun } from "./evidence-retention.mjs";
import { privateRecords, sealedObservation } from "./operator-records.mjs";
import { linkSync, unlinkSync, writeFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

const need = (condition, message) => { if (!condition) throw new Error(message); };
const capabilityName = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const requirementMark = /^### Requirement: (\S.*)$/;
const operationMark = /^## (ADDED|MODIFIED|REMOVED|RENAMED) Requirements$/;

// Match only real headings. Fenced examples may contain OpenSpec-like headings.
function headings(source) {
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const found = [];
  let fence = null;
  let comment = false;
  for (const [index, line] of lines.entries()) {
    const mark = /^ {0,3}(`{3,}|~{3,})(.*)$/.exec(line);
    if (fence) {
      if (mark && mark[1][0] === fence[0] && mark[1].length >= fence.length && !mark[2].trim()) fence = null;
      continue;
    }
    if (comment) { if (line.includes("-->")) comment = false; continue; }
    if (line.trimStart().startsWith("<!--")) { comment = !line.includes("-->"); continue; }
    if (mark) { fence = mark[1]; continue; }
    if (/^#{1,3} /.test(line)) found.push({ index, heading: line.trimEnd() });
  }
  need(!fence && !comment, "Unclosed Markdown block");
  return found.map(({ index, heading }, i) => ({ heading, body: lines.slice(index + 1, found[i + 1]?.index)
    .join("\n").replace(/^\n+|\n+$/g, "").trimEnd() }));
}

function currentSpec(source, capability) {
  const match = /^(?:\uFEFF)?---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(source);
  need(match, "Missing current-spec identity frontmatter");
  const entries = new Map();
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trimStart().startsWith("#")) continue;
    const field = /^([a-z_]+):[ \t]+([a-z0-9/-]+)(?:[ \t]+#.*)?[ \t]*$/.exec(line.trimEnd());
    need(field && !entries.has(field[1]), "Invalid or duplicate current-spec metadata field");
    entries.set(field[1], field[2]);
  }
  need(entries.size === 3 && entries.get("metadata_version") === "1" && entries.get("artifact") === "spec" &&
    entries.get("capability") === capability, "Current-spec identity metadata does not match the capability");
  const requirements = new Map();
  for (const section of headings(source.slice(match[0].length))) {
    const req = requirementMark.exec(section.heading);
    if (!req) continue;
    need(section.body && !requirements.has(req[1]), `Empty or duplicate current requirement: ${req[1]}`);
    requirements.set(req[1], section.body);
  }
  // A valid capability may have its last requirement removed.
  return requirements;
}

function operations(source) {
  const results = [];
  let action = null;
  for (const section of headings(source)) {
    const operation = operationMark.exec(section.heading);
    if (operation) {
      action = operation[1];
      if (action === "RENAMED") {
        const lines = section.body.split("\n").filter((line) => line.trim());
        need(lines.length > 0 && lines.length % 2 === 0, "Incomplete requirement rename");
        for (let i = 0; i < lines.length; i += 2) {
          const from = /^[-*] FROM: `?### Requirement: ([^`]+)`?$/.exec(lines[i])?.[1]?.trim();
          const to = /^[-*] TO: `?### Requirement: ([^`]+)`?$/.exec(lines[i + 1])?.[1]?.trim();
          need(from && to && from !== to, "Invalid FROM/TO requirement rename");
          results.push({ action, name: from, to });
        }
      } else need(!section.body.trim(), `Unexpected text in ${action} Requirements section`);
    } else {
      const req = requirementMark.exec(section.heading);
      if (req) {
        need(action && action !== "RENAMED" && (action === "REMOVED" || section.body), `Invalid delta requirement: ${req[1]}`);
        results.push({ action, name: req[1], body: section.body });
      } else if (section.heading.startsWith("## ")) action = null;
    }
  }
  need(results.length > 0 && new Set(results.map(({ name, action }) => `${action}:${name}`)).size === results.length,
    "Empty or duplicate delta requirements");
  return results;
}

export function checkPromotion({ capability, delta, current, previous }) {
  need(capability.split("/").every((part) => capabilityName.test(part)), "Invalid capability path");
  const actual = currentSpec(current, capability);
  const changes = operations(delta);
  const renamedTo = new Map(changes.filter(({ action }) => action === "RENAMED").map((entry) => [entry.to, entry.name]));
  const renamedFrom = new Set(renamedTo.values());
  const replaced = new Set(changes.filter(({ action }) => action === "MODIFIED").map(({ name }) => name));
  const parent = renamedTo.size ? currentSpec(previous, capability) : null;
  need(renamedTo.size === renamedFrom.size && changes.filter(({ action }) => action === "RENAMED").length === renamedTo.size,
    "Ambiguous requirement rename");
  for (const { action, name, body, to } of changes) {
    if (action === "ADDED" || action === "MODIFIED") {
      need(actual.get(name) === body, `Requirement ${name} is missing or differs from the delta`);
    } else {
      need(!actual.has(name), `Requirement ${name} still exists`);
      if (action === "RENAMED") need(parent.has(name) && actual.has(to) &&
        (replaced.has(to) || actual.get(to) === parent.get(name)), `Renamed requirement ${to} differs from its source`);
    }
  }
  return changes.length;
}

export function finishReadiness(input, result, completion, requireCheckout = true) {
  const { repo, change, head } = input;
  const report = (predicate, issue, promoted = []) => ({ schemaVersion: 1, change, head, ready: false, predicate, issue, promoted });
  if (result?.action !== "accept-result" || result.head !== (completion?.reviewedParent ?? head))
    return report("EXACT_RESULT_UNVERIFIED", null);
  let snapshot;
  let taskCompletion;
  try {
    snapshot = candidate(input, requireCheckout);
    if (completion) {
      need(result.independentZeroWaiver === true && input["gate-run"] && input["gate-run-sha256"],
        "Task completion requires sealed independent review and fresh exact child gates");
      taskCompletion = proveTaskCompletion(input, result.head, result.acceptedTaskIds);
    }
  }
  catch (error) { return report("CANDIDATE_UNVERIFIED", error.message); }
  if (!snapshot.tasksComplete) return report("NATIVE_OUTCOME_PENDING", null);
  const layout = planningLayout(change);
  const { inputs } = planning(repo, head, change, snapshot.customPlanning);
  const promoted = [];
  for (const file of Object.keys(inputs).filter((name) => name.startsWith(`${layout.specs}/`) && name.endsWith("/spec.md"))) {
    const capability = file.slice(layout.specs.length + 1, -"/spec.md".length);
    const currentFile = `openspec/specs/${capability}/spec.md`;
    try {
      const delta = committedDocument(repo, head, file);
      const current = committedDocument(repo, head, currentFile);
      const previous = /^## RENAMED Requirements\r?$/m.test(delta) ? committedDocument(repo, snapshot.base, currentFile) : undefined;
      promoted.push({ capability, requirements: checkPromotion({ capability, delta, current, previous }) });
    } catch (error) {
      return report("CURRENT_SPEC_PROMOTION_UNVERIFIED", { capability, path: currentFile, reason: error.message }, promoted);
    }
  }
  return { schemaVersion: 1, change, head, ready: true, predicate: null, issue: null, promoted,
    ...(taskCompletion ? { taskCompletion } : {}), ...(result.reviewProof ? { reviewProof: result.reviewProof } : {}), authority: "separate-finish-grant-required" };
}

export async function finishPrFixReadiness(input, result, ref, verifyHandover, options) {
  const readiness = finishReadiness(input, { action: "accept-result", head: input.head });
  if (!readiness.ready) return readiness;
  try {
    need(result?.action === "accept-result" && result.independentZeroWaiver === true,
      "Accepted ancestor review or gates differ");
    const { proof, gateAuthority } = options.remediationEvidence ?
      await verifyRemediationEvidence(input, options.remediationEvidence, ref, verifyHandover) :
      await verifyPrFixLineage(input, ref, verifyHandover,
        { ...options, acceptedAncestorGate: result.gateReference, approvedTaskGates: result.approvedTaskGates,
          requireAcceptedTaskIds: true, acceptedTaskIds: result.acceptedTaskIds });
    need(result.head === proof.reviewedAncestor && result.gateReference === proof.ancestorGate &&
      options.reviewReference === proof.ancestorReview.reference, "Accepted ancestor review or gates differ");
    return { ...readiness, prFixLineage: proof, ...(proof.ancestorReview.reviewProof ? { reviewProof: proof.ancestorReview.reviewProof } : {}), ...(gateAuthority ? { gateAuthority } : {}) };
  } catch (error) {
    return { ...readiness, ready: false, predicate: "FULL_EXACT_HEAD_REVIEW_REQUIRED", issue: error.message };
  }
}

// Compose existing exact-edge verifiers without allowing the direct-edit route
// to substitute a worker checkpoint or weaken either review or gate proof.
export async function directEditReview({ request, custody, identity, records, policy, gate, approvedGates,
  pullRequest, integrated, verified, verifyHandover, gatePass, verifyReview, verifyIntegration }) {
  const completion = custody.taskCompletion;
  if (completion) {
    need(completion.acceptanceChild === request.head || custody.prFixLineage, 'Direct-edit completion child is not the candidate');
    const proof = proveTaskCompletion({ ...request, head: completion.acceptanceChild }, completion.reviewedParent, completion.taskIds);
    need(proof.acceptanceChild === completion.acceptanceChild &&
      JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds), 'Direct-edit task completion differs');
  }
  if (custody.prFixLineage) {
    const lineage = await verifyPrFixLineage(request, custody.prFixLineage, verifyHandover, {
      workspace: identity.workspace, records, hostConfigurationSha256: custody.hostConfigurationSha256, pullRequest,
      ...(request.mode === 'task-guided' ? { acceptedAncestorGate: custody.ancestorGate,
        approvedTaskGates: approvedGates } : {}),
      ...(completion ? { requireAcceptedTaskIds: true, acceptedTaskIds: completion.taskIds } : {}),
    });
    const proof = lineage.proof;
    need(proof.finalGate === gate.reference && (!completion || proof.reviewedAncestor === completion.reviewedParent &&
      proof.acceptanceChild === completion.acceptanceChild && JSON.stringify(proof.taskIds) === JSON.stringify(completion.taskIds)),
    'Direct-edit PR-fix lineage differs from completion or final gates');
    verifyIntegration(request, proof, integrated, verified);
    need(proof.ancestorReview.session === custody.implementationReview.session &&
      proof.ancestorReview.reference === custody.implementationReview.reference &&
      stableJson(proof.ancestorReview.reviewProof) === stableJson(custody.implementationReview.reviewProof),
      'Direct-edit ancestor review differs from the retained review');
    return { reviewProof: proof.ancestorReview.reviewProof, completion, prFix: lineage };
  }
  const head = completion?.reviewedParent ?? request.head;
  const reviewedGate = completion ? gatePass(completion.reviewedGate, records, identity, head, approvedGates) : gate;
  need(reviewedGate.passed, 'Direct-edit reviewed parent gates failed');
  const reviewProof = await verifyReview({ policy, identity, records, readback: custody.implementationReview,
    handover: custody.handover, head, base: request.plan, gate: reviewedGate,
    host: custody.hostConfigurationSha256, verifyHandover });
  return { reviewProof, completion };
}

// Local readiness is not a merge receipt: it binds the reviewed parent and
// exact child gates, and leaves protected finish under separate authority.
export async function directEditReadiness(input, verifyHandover) {
  try {
    const { repo, head, plan, change, base, review, parentGate, childGate, acceptedTaskIds } = input;
    need(input.mode === 'goal-first' && repo === input.workspace && typeof verifyHandover === 'function' && Array.isArray(acceptedTaskIds) &&
      acceptedTaskIds.length > 0 && review && parentGate && childGate, 'Missing direct-edit local evidence');
    need(['verifier', 'request', 'expect', 'exportDirectory', 'output'].every((key) =>
      typeof review[key] === 'string' && separate(repo, review[key])), 'Direct-edit review evidence overlaps the implementation');
    const snapshot = candidate(input, false), goal = goalSnapshot(repo, plan, change, base);
    need(goal.digest === input['expect-plan'] && snapshot.tasksComplete, 'Direct-edit candidate identity differs');
    const frozen = planning(repo, plan, change, snapshot.customPlanning);
    const replay = await verifyHandover(review);
    const proof = replay.reviewProof, parent = proof?.reviewedHead;
    need(replay.phase === 'complete' && replay.deliveryAccepted === false && proof?.zeroWaiver === true &&
      proof.reviewedPlan === plan && proof.reviewedPlanDigest === frozen.digest &&
      replay.result?.identity?.change === change && replay.reviewSnapshot?.target === parent &&
      replay.reviewSnapshot?.base === plan && replay.reviewSnapshot?.plan === plan && replay.reviewSnapshot?.planDigest === frozen.digest &&
      stableJson(replay.result.identity.inputs) === stableJson(frozen.inputs) &&
      replay.reviewPolicyBinding?.parent === base && replay.reviewPolicyBinding?.target === input.target &&
      /^[a-f0-9]{64}$/.test(input.hostConfigurationSha256 ?? '') && replay.reviewConfigurationSha256 === input.hostConfigurationSha256 &&
      replay.result?.runtime?.readOnly === true && replay.result.runtime.session !== replay.request?.authority?.authorSession &&
      replay.result.runtime.session !== replay.request?.authority?.orchestrator &&
      replay.result?.findings?.length === 0 && replay.result?.coverageLimitations?.length === 0 &&
      replay.request?.acceptance?.includes(`goal-contract:${goal.digest}`) &&
      [repo, input.workspace].every((root) => root && separate(root, replay.result.identity.workspace)),
    'Direct-edit review identity or zero-waiver proof differs');
    const gate = (ref, revision) => {
      need(ref && typeof ref.file === 'string' && separate(repo, ref.file) && separate(input.workspace, ref.file), 'Gate overlaps checkout');
      const bytes = readBounded(ref.file); need(sha256(bytes) === ref.sha256, 'Gate file pin differs');
      const run = JSON.parse(bytes);
      const result = verifyGateRun(run, { implementation: input.workspace, head: revision, tree: exactTree(repo, revision),
        mode: input.mode, change, plan, planDigest: goal.digest, gates: goal.contract.gates });
      need(result.passed, 'Direct-edit gates failed'); return result;
    };
    const reviewedGate = gate(parentGate, parent);
    need(replay.request.acceptance.includes(`gate-run:${reviewedGate.reference}`), 'Review does not bind the parent gate');
    gate(childGate, head);
    return finishReadiness({ ...input, 'gate-run': childGate.file, 'gate-run-sha256': childGate.sha256 },
      { action: 'accept-result', head: parent, acceptedTaskIds, independentZeroWaiver: true, reviewProof: proof },
      { reviewedParent: parent }, false);
  } catch (error) {
    return { schemaVersion: 1, change: input.change, head: input.head, ready: false,
      predicate: 'DIRECT_EDIT_EVIDENCE_UNVERIFIED', issue: error.message };
  }
}

function directGateRows(records, ref, revision) {
  need(ref?.file?.startsWith(records + path.sep), 'Direct-edit gate is outside records');
  const bytes = readBounded(ref.file); need(sha256(bytes) === ref.sha256, 'Direct-edit gate pin differs');
  const run = JSON.parse(bytes);
  const commands = run.kind === 'exact-gate-bundle' ? run.results.map(({ record }) => record) :
    run.kind === 'disposable-gate-run' ? run.commands.slice(run.bootstrapCount) : null;
  need(Array.isArray(commands) && commands.length && commands.every((record) => record?.complete && record.revision === revision &&
    Array.isArray(record.argv) && Number.isInteger(record.exitStatus)), 'Direct-edit gate records are incomplete');
  return commands.map((record) => ({ command: record.argv.join(' '), argv: record.argv,
    commit: revision, exitCode: record.exitStatus, evidence: ref.file }));
}

// Called only after the direct custody replay has verified each gate bundle.
export function verifyDirectReceiptRows(record, custodyRef, request, replay) {
  const custody = sealedObservation(custodyRef), records = custody.records;
  const lineage = custody.prFixLineage ? sealedObservation(custody.prFixLineage) : null;
  const parent = replay.completion?.reviewedParent ?? replay.prFix?.proof.reviewedAncestor ?? request.head;
  const parentRef = lineage?.ancestorGate ?? custody.taskCompletion?.reviewedGate ?? custody.implementationGate;
  const expected = [directGateRows(records, parentRef, parent), directGateRows(records, custody.integratedGate, record.verified)];
  for (const [actual, rows] of [[record.review?.gates, expected[0]], [record.gates, expected[1]]]) {
    need(Array.isArray(actual) && actual.length === rows.length && actual.every((item, i) =>
      item?.command === rows[i].command && item.commit === rows[i].commit && item.exitCode === rows[i].exitCode &&
      typeof item.evidence === 'string' && item.evidence.trim() &&
      (item.argv === undefined || stableJson(item.argv) === stableJson(rows[i].argv))), 'Direct-edit receipt gates differ from retained captures');
  }
  return { reviewGates: expected[0], integratedGates: expected[1] };
}

// Package retained operator facts, then replay the same verification used by
// closeout before publishing a no-overwrite record. Authority is authenticated
// independently by the caller; this function does not grant remote actions.
export async function sealDirectEdit(input, verifyHandover) {
  const { kind, request, output, payload = {}, verification = {} } = input;
  need(['authority', 'custody', 'closure', 'receipt'].includes(kind) && request && typeof verifyHandover === 'function',
    'Invalid direct-edit seal request');
  const workspace = payload.identity?.workspace ?? input.workspace;
  const records = privateRecords(input.records, [request.repo, workspace]);
  need(path.isAbsolute(output) && path.dirname(output) === records, 'Direct-edit seal output must be a direct child of private records');
  let value;
  if (kind === 'authority') {
    need(typeof input.authoritySource?.file === 'string' && input.authoritySource.file.startsWith(records + path.sep),
      'Authority source must be retained in private records');
    value = sealedObservation(input.authoritySource);
    need(value.schemaVersion === 1 && value.kind === 'direct-edit-authority' && value.authorized === true &&
      value.identity?.repo === request.repo && value.identity.workspace === workspace && value.identity.change === request.change &&
      value.identity.plan === request.plan && value.identity.planDigest === request['expect-plan'] &&
      value.identity.candidate === request.head && value.identity.policyRevision === request.base && value.identity.targetRevision === request.target &&
      typeof value.reference === 'string' && value.reference.trim() && typeof value.orchestrator === 'string' && value.orchestrator.trim() &&
      /^[a-f0-9]{64}$/.test(value.hostConfigurationSha256 ?? '') && /^[a-f0-9]{64}$/.test(value.verifierSha256 ?? '') &&
      Array.isArray(value.closureGates) && value.closureGates.length > 0,
    'Retained direct-edit authority differs from request');
  } else if (kind === 'custody' || kind === 'closure') {
    const handover = payload.handover;
    const replay = await verifyHandover(handover), proof = replay.reviewProof;
    need(replay.phase === 'complete' && replay.deliveryAccepted === false && proof?.zeroWaiver === true &&
      replay.result?.findings?.length === 0 && replay.result?.coverageLimitations?.length === 0,
    'Direct-edit seal needs an independent zero-waiver review');
    const review = { session: proof.session, reference: proof.reference, reviewProof: proof };
    if (kind === 'custody') {
      value = { schemaVersion: 1, kind: 'direct-edit-custody', records, identity: payload.identity,
        authority: payload.authority, implementationGate: payload.implementationGate, integratedGate: payload.integratedGate,
        implementationReview: review, handover, mergeReadbacks: payload.mergeReadbacks,
        hostConfigurationSha256: payload.hostConfigurationSha256,
        ...(payload.taskCompletion ? { taskCompletion: payload.taskCompletion } : {}),
        ...(payload.prFixLineage ? { prFixLineage: payload.prFixLineage } : {}),
        ...(payload.ancestorGate ? { ancestorGate: payload.ancestorGate } : {}) };
    } else {
      value = { schemaVersion: 1, kind: 'direct-edit-closure', integrated: payload.integrated, head: payload.head,
        merge: payload.merge, receiptSha256: payload.receiptSha256, pullRequest: payload.pullRequest, gate: payload.gate,
        handover, mergeReadbacks: payload.mergeReadbacks,
        review: { factual: true, head: payload.head, verdict: 'pass', findings: [], ...review } };
    }
  } else {
    const { replayDirectEditCustody } = await import('./protected-finish.mjs');
    const custodyRef = verification.directEditCustody, custody = sealedObservation(custodyRef);
    const replay = await replayDirectEditCustody(request, { ...verification, verifyHandover });
    const parent = replay.completion?.reviewedParent ?? replay.prFix?.proof.reviewedAncestor ?? request.head;
    const lineage = custody.prFixLineage ? sealedObservation(custody.prFixLineage) : null;
    const parentRef = lineage?.ancestorGate ?? custody.taskCompletion?.reviewedGate ?? custody.implementationGate;
    const reviewGates = directGateRows(records, parentRef, parent), gates = directGateRows(records, custody.integratedGate, verification.verified);
    const completion = replay.completion && { reviewedParent: replay.completion.reviewedParent,
      acceptanceChild: replay.completion.acceptanceChild, taskIds: replay.completion.taskIds };
    value = { schemaVersion: 2, change: request.change, issueUrl: verification.issue, mode: request.mode,
      base: request.base, head: request.head, plan: request.plan, planDigest: request['expect-plan'],
      integrated: verification.integrated, verified: verification.verified, integrationReference: verification.pullRequest, gates,
      review: { schemaVersion: 1, change: request.change, issueUrl: verification.issue, head: parent, planDigest: request['expect-plan'],
        verdict: 'pass', findings: [], reviewer: replay.reviewProof.session, reference: replay.reviewProof.reference, gates: reviewGates },
      reviewProof: replay.reviewProof, directEditCustody: { schemaVersion: 1, kind: 'direct-edit',
        custodySha256: custodyRef.sha256, integratedGateSha256: replay.integratedGateSha256 },
      ...(completion ? { taskCompletion: completion } : {}), ...(replay.prFix ? { prFixLineage: replay.prFix.proof } : {}),
      ...(replay.hermes ? { hermes: { command: 'npm run test:security', commit: verification.verified,
        exitCode: 1, baselineDisposition: replay.hermes } } : {}) };
  }
  const bytes = Buffer.from(stableJson(value) + '\n');
  const temporary = path.join(records, `.direct-edit-seal-${randomUUID()}.json`);
  writeFileSync(temporary, bytes, { flag: 'wx', mode: 0o600 });
  const ref = { file: temporary, sha256: sha256(bytes) };
  if (kind === 'custody' || kind === 'closure') {
    const { replayDirectEditCustody } = await import('./protected-finish.mjs');
    await replayDirectEditCustody(request, { ...verification, verifyHandover,
      ...(kind === 'custody' ? { directEditCustody: ref } : { directClosure: ref }) });
  } else if (kind === 'receipt') {
    const { verifyReceiptEvidence } = await import('./change-guard.mjs');
    const checked = await verifyReceiptEvidence({ ...verification, repo: request.repo, change: request.change, receipt: temporary, verifyHandover,
      integrationReference: verification.pullRequest }, false);
    need(checked.head === request.head && checked.plan === request.plan && checked.base === request.base &&
      checked.planDigest === request['expect-plan'], 'Receipt differs from the direct-edit request');
  }
  linkSync(temporary, output); unlinkSync(temporary);
  return { ok: true, kind, output, sha256: ref.sha256, remoteAuthorized: false };
}
