import assert from "node:assert/strict";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { replayDirectEditCustody } from "../skills/software-development/openspec-delivery/scripts/protected-finish.mjs";
import { verifyReceiptEvidence } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";
import { directEditReadiness, sealDirectEdit } from "../skills/software-development/openspec-delivery/scripts/finish-readiness.mjs";

export function registerDirectEditTests({ test, fixture, git }) {
test("schema-3 operator waiver closes only the exact independently reviewed findings", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", false, false, false, true, false, true);
  const { identity, repo, head, workspace, records, change, issue } = f;
  const candidateGate = f.gate(head, "waived-candidate"), integratedGate = f.gate(head, "waived-integrated");
  const review = f.makeReview(head, identity.plan, candidateGate.wrapperSha256, "waived-implementation");
  const finding = { severity: "medium", path: "accepted.txt", line: 1, impact: "Fixture", trigger: "Fixture", remedy: "Follow-up" };
  const replay = JSON.parse(readFileSync(review.handover.request));
  replay.reviewProof.zeroWaiver = false;
  Object.assign(replay.result, { verdict: "findings", nativeVerdict: "Verdict: Findings", findings: [finding] });
  const replayRef = f.save("waived-review-replay", replay);
  const handover = { ...review.handover, request: replayRef.file, expect: replayRef.file, output: replayRef.file,
    exportDirectory: replayRef.file, requestFileSha256: replayRef.sha256, expectFileSha256: replayRef.sha256 };
  const waived = { operatorWaiver: { reference: "operator-waiver", obligation: "implementation-review-findings" },
    deferredItems: [{ source: review.reference, severity: finding.severity, path: finding.path, line: finding.line,
      disposition: "deferred", rationale: "Approved follow-up", followUp: "issue-184" }] };
  const authority = f.save("waived-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: true,
    reference: "operator", orchestrator: "orchestrator", identity, integrated: head, verified: head, pullRequest: f.url + "1",
    hostConfigurationSha256: f.hostConfiguration.sha256, verifierSha256: review.handover.verifierSha256,
    closureGates: [["npm", "test"]], waivedReceipt: waived });
  const directEditCustody = f.save("waived-custody", { schemaVersion: 1, kind: "direct-edit-custody", records, identity, authority,
    implementationGate: candidateGate.ref, integratedGate: integratedGate.ref, handover,
    implementationReview: { session: review.session, reference: review.reference, reviewProof: replay.reviewProof },
    mergeReadbacks: f.pr(1, head, "MERGED", head).assertion, hostConfigurationSha256: f.hostConfiguration.sha256 });
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, "expect-plan": identity.planDigest };
  const verification = { issue, pullRequest: f.url + "1", integrated: head, verified: head, target: head,
    policyTarget: identity.targetRevision, limit: 10, directEditCustody, waived };
  const sealed = await sealDirectEdit({ kind: "receipt", request, records, workspace,
    output: path.join(records, "operator-waived.json"), verification }, f.verifyHandover);
  const receipt = JSON.parse(readFileSync(sealed.output));
  assert.equal(receipt.schemaVersion, 3);
  assert.equal(receipt.reviewProof.zeroWaiver, false);
  assert.deepEqual(receipt.review.findings, [finding]);
  const verify = (file) => verifyReceiptEvidence({ ...verification, repo, change, receipt: file,
    verifyHandover: f.verifyHandover }, false);
  assert.equal((await verify(sealed.output)).deterministicClosureEligible, false);
  const wrong = f.save("waived-stale-source", { ...receipt, deferredItems: [{ ...waived.deferredItems[0], source: "wrong-review" }] });
  await assert.rejects(verify(wrong.file), /independently retained authority/);
});

test("schema-2 direct closure verifies the archive tree without a paid closure review", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", false, false, false, true, false, true);
  const { identity, head, repo, workspace, records, change, issue } = f;
  const authority = f.save("record-only-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: true,
    reference: "operator", orchestrator: "orchestrator", identity, integrated: head, verified: head, pullRequest: f.url + "1",
    hostConfigurationSha256: f.hostConfiguration.sha256, verifierSha256: sha256("fixture-review-verifier"), closureGates: [["npm", "test"]] });
  const candidateGate = f.gate(head, "record-only-candidate"), integratedGate = f.gate(head, "record-only-integrated");
  const review = f.makeReview(head, identity.plan, candidateGate.wrapperSha256, "record-only-implementation");
  const custody = { schemaVersion: 1, kind: "direct-edit-custody", records, identity, authority,
    implementationGate: candidateGate.ref, integratedGate: integratedGate.ref,
    implementationReview: { session: review.session, reference: review.reference, reviewProof: review.proof },
    handover: review.handover, mergeReadbacks: f.pr(1, head, "MERGED", head).assertion, hostConfigurationSha256: f.hostConfiguration.sha256 };
  const receipt = f.save("record-only-receipt", { schemaVersion: 2, sample: "bound bytes" });
  const archive = `openspec/changes/archive/2026-12-01-${change}`;
  mkdirSync(path.join(workspace, 'openspec/changes/archive'), { recursive: true });
  git(workspace, 'mv', `openspec/changes/${change}`, archive);
  mkdirSync(path.join(workspace, archive, 'evidence'));
  const receiptPath = `${archive}/evidence/receipt.json`;
  copyFileSync(receipt.file, path.join(workspace, receiptPath));
  git(workspace, 'add', '.'); git(workspace, 'commit', '-m', 'record-only closure');
  const closureHead = git(workspace, 'rev-parse', 'HEAD'), closureGate = f.gate(closureHead, 'record-only-closure');
  const closure = { schemaVersion: 2, kind: 'direct-edit-closure', integrated: head, head: closureHead, merge: closureHead,
    receiptSha256: receipt.sha256, receiptPath, archive, pullRequest: f.url + '2', gate: closureGate.ref,
    mergeReadbacks: f.pr(2, closureHead, 'MERGED', closureHead).assertion };
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, 'expect-plan': identity.planDigest };
  const invoke = (value) => replayDirectEditCustody(request, { directEditCustody: f.save('record-only-custody', custody),
    directClosure: f.save('record-only-closure', value), verifyHandover: f.verifyHandover, issue, pullRequest: f.url + '1',
    integrated: head, verified: head, archiveHead: value.head, receiptSha256: receipt.sha256 });
  assert.equal((await invoke(closure)).closureReviewProof, undefined);
  const custodyRef = f.save('record-only-custody-for-seal', custody);
  const sealed = await sealDirectEdit({ kind: 'closure', request, records, workspace,
    output: path.join(records, 'record-only-closure.json'), payload: closure,
    verification: { directEditCustody: custodyRef, issue, pullRequest: f.url + '1', integrated: head, verified: head,
      archiveHead: closureHead, receiptSha256: receipt.sha256 } }, f.verifyHandover);
  assert.equal(JSON.parse(readFileSync(sealed.output)).schemaVersion, 2);
  writeFileSync(path.join(workspace, 'extra.txt'), 'unexpected source change');
  git(workspace, 'add', '.'); git(workspace, 'commit', '-m', 'non-record change');
  const altered = git(workspace, 'rev-parse', 'HEAD'), gate = f.gate(altered, 'record-only-altered');
  await assert.rejects(invoke({ ...closure, head: altered, merge: altered, gate: gate.ref,
    mergeReadbacks: f.pr(2, altered, 'MERGED', altered).assertion }), /Non-archive content changed/);
});
test("local direct-edit readiness verifies parent review and both exact gate bundles", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", true, true, false, true);
  const { identity, repo, change, acceptanceChild, reviewedParent } = f;
  const parentGate = f.gate(reviewedParent, "readiness-parent");
  const childGate = f.gate(acceptanceChild, "readiness-child");
  const review = f.makeReview(reviewedParent, identity.plan, parentGate.wrapperSha256, "readiness");
  const input = { repo: f.workspace, workspace: f.workspace, change, head: acceptanceChild, base: identity.policyRevision,
    plan: identity.plan, target: identity.targetRevision, mode: identity.mode, "expect-plan": identity.planDigest,
    parentGate: parentGate.ref, childGate: childGate.ref,
    review: { ...review.handover, verifier: path.join(f.root, "fixture-verifier.mjs") }, acceptedTaskIds: ["1.1"],
    hostConfigurationSha256: f.hostConfiguration.sha256 };
  const verify = async (ref) => ({ ...await f.verifyHandover(ref), deliveryAccepted: false });
  const ready = await directEditReadiness(input, verify);
  assert.equal(ready.ready, true, JSON.stringify(ready));
  assert.equal((await directEditReadiness({ ...input, parentGate: childGate.ref }, verify)).ready, false);
  assert.equal((await directEditReadiness({ ...input, hostConfigurationSha256: "f".repeat(64) }, verify)).ready, false);
  assert.equal((await directEditReadiness({ ...input, review: { ...input.review, verifier: path.join(f.workspace, "verifier.mjs") } }, verify)).ready, false);
  assert.equal((await directEditReadiness(input, async (ref) => { const value = await verify(ref); value.reviewProof.zeroWaiver = false; return value; })).ready, false);
  assert.equal((await directEditReadiness(input, async (ref) => { const value = await verify(ref);
    value.result.runtime.session = value.request.authority.orchestrator; return value; })).ready, false);
});
test("direct-edit custody replays independently reviewed PR-fix lineage", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", true, true);
  const { identity, head, repo, records, change, issue, reviewedParent, acceptanceChild, lineage, opened } = f;
  const authority = f.save("direct-fix-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: true,
    reference: "operator", orchestrator: "orchestrator", identity, integrated: head, verified: head, pullRequest: f.url + "1",
    hostConfigurationSha256: f.hostConfiguration.sha256, verifierSha256: sha256("fixture-review-verifier"),
    approvedGates: [["npm", "test"]], closureGates: [["npm", "test"]] });
  const custody = { schemaVersion: 1, kind: "direct-edit-custody", records, identity, authority,
    implementationGate: lineage.implementationGate.ref, integratedGate: lineage.implementationGate.ref,
    ancestorGate: lineage.parentGate.wrapperSha256, prFixLineage: lineage.ref, handover: opened.handover,
    implementationReview: { session: opened.session, reference: opened.reference, reviewProof: opened.proof },
    taskCompletion: { reviewedParent, acceptanceChild, taskIds: ["1.1"] },
    mergeReadbacks: f.pr(1, head, "MERGED", head).assertion, hostConfigurationSha256: f.hostConfiguration.sha256 };
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, "expect-plan": identity.planDigest };
  const run = (value) => replayDirectEditCustody(request, { directEditCustody: f.save("direct-fix", value),
    verifyHandover: f.verifyHandover, issue, pullRequest: f.url + "1", integrated: head, verified: head });
  assert.equal((await run(custody)).prFix.proof.acceptanceChild, acceptanceChild);
  const custodyRef = f.save("direct-fix-seal-source", custody);
  const sealed = await sealDirectEdit({ kind: "receipt", request, records, workspace: f.workspace,
    output: path.join(records, "direct-fix-receipt.json"), verification: { issue, pullRequest: f.url + "1", integrated: head,
      verified: head, target: head, policyTarget: identity.targetRevision, limit: 10,
      directEditCustody: custodyRef, prFixLineage: lineage.ref } },
  async (ref) => ({ ...await f.verifyHandover(ref), deliveryAccepted: false }));
  assert.equal(JSON.parse(readFileSync(sealed.output)).prFixLineage.acceptanceChild, acceptanceChild);
  await assert.rejects(run({ ...custody, prFixLineage: { ...lineage.ref, sha256: "f".repeat(64) } }), /seal mismatch/i);
});
test("direct-edit custody verifies a checkbox-only child against the reviewed parent", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", true, false, false, true);
  const { identity, head, repo, records, change, issue, reviewedParent } = f;
  const parentGate = f.gate(reviewedParent, "direct-parent-gate");
  const childGate = f.gate(head, "direct-child-gate");
  const review = f.makeReview(reviewedParent, identity.plan, parentGate.wrapperSha256, "direct-parent");
  const authority = f.save("direct-child-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: true,
    reference: "operator", orchestrator: "orchestrator", identity, integrated: head, verified: head, pullRequest: f.url + "1",
    hostConfigurationSha256: f.hostConfiguration.sha256, verifierSha256: sha256("fixture-review-verifier"), closureGates: [["npm", "test"]] });
  const custody = { schemaVersion: 1, kind: "direct-edit-custody", records, identity, authority,
    implementationGate: childGate.ref, integratedGate: childGate.ref, handover: review.handover,
    implementationReview: { session: review.session, reference: review.reference, reviewProof: review.proof },
    taskCompletion: { reviewedParent, acceptanceChild: head, taskIds: ["1.1"], reviewedGate: parentGate.ref },
    mergeReadbacks: f.pr(1, head, "MERGED", head).assertion, hostConfigurationSha256: f.hostConfiguration.sha256 };
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, "expect-plan": identity.planDigest };
  const run = (value) => replayDirectEditCustody(request, { directEditCustody: f.save("direct-child", value),
    verifyHandover: f.verifyHandover, issue, pullRequest: f.url + "1", integrated: head, verified: head });
  assert.equal((await run(custody)).completion.acceptanceChild, head);
  const custodyRef = f.save("direct-child-receipt-custody", custody);
  const gates = (revision) => [{ command: "npm test", commit: revision, exitCode: 0, evidence: "synthetic gate" }];
  const receipt = f.save("direct-child-receipt", { schemaVersion: 2, change, issueUrl: issue, mode: identity.mode,
    base: identity.policyRevision, head, plan: identity.plan, planDigest: identity.planDigest, integrated: head, verified: head,
    integrationReference: f.url + "1", gates: gates(head), taskCompletion: { reviewedParent, acceptanceChild: head, taskIds: ["1.1"] },
    review: { schemaVersion: 1, change, issueUrl: issue, head: reviewedParent, planDigest: identity.planDigest,
      verdict: "pass", findings: [], reviewer: review.session, reference: review.reference, gates: gates(reviewedParent) },
    reviewProof: review.proof, directEditCustody: { schemaVersion: 1, kind: "direct-edit",
      custodySha256: custodyRef.sha256, integratedGateSha256: childGate.ref.sha256 } });
  assert.equal((await verifyReceiptEvidence({ repo, change, target: head, receipt: receipt.file, issue,
    policyTarget: identity.targetRevision, integrationReference: f.url + "1", limit: 10,
    directEditCustody: custodyRef, verifyHandover: f.verifyHandover }, false)).taskCompletion.acceptanceChild, head);
  await assert.rejects(run({ ...custody, taskCompletion: { ...custody.taskCompletion, acceptanceChild: identity.plan } }), /completion|child/i);
  await assert.rejects(run({ ...custody, taskCompletion: { ...custody.taskCompletion, reviewedGate: childGate.ref } }), /gate|head|revision/i);
});
test("direct-edit custody replays independent exact evidence and rejects tampering", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only", false, false, false, true);
  const { identity, head, repo, workspace, records, change, issue } = f;
  const authority = f.save("direct-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: true,
    reference: "operator-decision", orchestrator: "orchestrator", identity, integrated: head, verified: head,
    pullRequest: f.url + "1", hostConfigurationSha256: f.hostConfiguration.sha256, verifierSha256: sha256("fixture-review-verifier"), closureGates: [["npm", "test"]] });
  const candidateGate = f.gate(head, "direct-candidate-gate");
  const integratedGate = f.gate(head, "direct-integrated-gate");
  const review = f.makeReview(head, identity.plan, candidateGate.wrapperSha256, "direct-implementation");
  const custody = { schemaVersion: 1, kind: "direct-edit-custody", records, identity, authority,
    implementationGate: candidateGate.ref, integratedGate: integratedGate.ref,
    implementationReview: { session: review.session, reference: review.reference, reviewProof: review.proof },
    handover: review.handover, mergeReadbacks: f.pr(1, head, "MERGED", head).assertion,
    hostConfigurationSha256: f.hostConfiguration.sha256 };
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, "expect-plan": identity.planDigest };
  const invoke = (record, changes = {}) => replayDirectEditCustody(request, { directEditCustody: f.save("custody", record),
    verifyHandover: f.verifyHandover, issue, pullRequest: f.url + "1", integrated: head, verified: head, ...changes });
  const accepted = await invoke(custody);
  assert.equal(accepted.reviewProof.zeroWaiver, true);
  assert.equal(accepted.integratedGateSha256, integratedGate.ref.sha256);
  const custodyRef = f.save("direct-receipt-custody", custody);
  const gates = [{ command: "npm test", commit: head, exitCode: 0, evidence: "synthetic gate" }];
  const receipt = f.save("direct-receipt", { schemaVersion: 1, change, issueUrl: issue, mode: identity.mode,
    base: identity.policyRevision, head, plan: identity.plan, planDigest: identity.planDigest,
    integrated: head, verified: head, integrationReference: f.url + "1", gates,
    review: { schemaVersion: 1, change, issueUrl: issue, head, planDigest: identity.planDigest,
      verdict: "pass", findings: [], reviewer: review.session, reference: review.reference, gates },
    reviewProof: review.proof, directEditCustody: { schemaVersion: 1, kind: "direct-edit",
      custodySha256: custodyRef.sha256, integratedGateSha256: integratedGate.ref.sha256 } });
  const guard = { repo, change, target: head, receipt: receipt.file, issue, policyTarget: identity.targetRevision,
    integrationReference: f.url + "1", limit: 10, directEditCustody: custodyRef, verifyHandover: f.verifyHandover };
  assert.equal((await verifyReceiptEvidence(guard, false)).reviewProof.zeroWaiver, true);
  const verify = async (ref) => ({ ...await f.verifyHandover(ref), deliveryAccepted: false });
  const common = { request, records, workspace, verification: { issue, pullRequest: f.url + "1", integrated: head, verified: head } };
  await assert.rejects(sealDirectEdit({ ...common, kind: "unknown", output: path.join(records, "invalid-kind.json") }, verify), /seal request/);
  await assert.rejects(sealDirectEdit({ ...common, kind: "authority", authoritySource: authority,
    output: path.join(workspace, "invalid-output.json") }, verify), /private records/);
  const sealedAuthority = await sealDirectEdit({ ...common, kind: "authority", authoritySource: authority,
    output: path.join(records, "sealed-authority.json") }, verify);
  const sealedAuthorityRef = { file: sealedAuthority.output, sha256: sealedAuthority.sha256 };
  const sealedCustody = await sealDirectEdit({ ...common, kind: "custody", output: path.join(records, "sealed-custody.json"),
    payload: { ...custody, authority: sealedAuthorityRef } }, verify);
  const sealedCustodyRef = { file: sealedCustody.output, sha256: sealedCustody.sha256 };
  await assert.rejects(sealDirectEdit({ ...common, kind: "custody", output: path.join(records, "bad-review.json"),
    payload: { ...custody, authority: sealedAuthorityRef } }, async (ref) => { const result = await verify(ref);
    result.reviewProof.zeroWaiver = false; return result; }), /zero-waiver/);
  const sealedReceipt = await sealDirectEdit({ ...common, kind: "receipt", output: path.join(records, "sealed-receipt.json"),
    verification: { ...guard, ...common.verification, directEditCustody: sealedCustodyRef } }, verify);
  assert.equal(JSON.parse(readFileSync(sealedReceipt.output)).schemaVersion, 2);
  const deniedOutput = path.join(records, "invalid-custody.json");
  await assert.rejects(sealDirectEdit({ ...common, kind: "custody", output: deniedOutput,
    payload: { ...custody, authority: sealedAuthorityRef, integratedGate: { ...integratedGate.ref, sha256: "f".repeat(64) } } }, verify), /identity mismatch/);
  assert.equal(existsSync(deniedOutput), false);
  await assert.rejects(verifyReceiptEvidence({ ...guard, directEditCustody: undefined }, false), /custody/i);
  await assert.rejects(invoke({ ...custody, hostConfigurationSha256: "f".repeat(64) }), /authority|identity/);
  const deniedAuthority = f.save("denied-direct-authority", { schemaVersion: 1, kind: "direct-edit-authority", authorized: false,
    reference: "operator-decision", orchestrator: "orchestrator", identity, integrated: head, verified: head,
    pullRequest: f.url + "1", hostConfigurationSha256: f.hostConfiguration.sha256,
    verifierSha256: sha256("fixture-review-verifier"), closureGates: [["npm", "test"]] });
  await assert.rejects(invoke({ ...custody, authority: deniedAuthority }), /authority/);
  await assert.rejects(invoke({ ...custody, integratedGate: f.gate(head, "failed-direct-gate", 1).ref }), /integrated gates failed/);
  await assert.rejects(invoke({ ...custody, mergeReadbacks: f.pr(1, head, "MERGED", identity.plan).assertion }), /merge commit differs/);
  await assert.rejects(invoke({ ...custody, integratedGate: { ...integratedGate.ref, sha256: "f".repeat(64) } }), /identity mismatch/);
  await assert.rejects(invoke({ ...custody, implementationReview: { ...custody.implementationReview, reviewProof: { ...review.proof, zeroWaiver: false } } }), /review|proof/i);
  await assert.rejects(invoke(custody, { archiveHead: head }), /closure/);
  writeFileSync(path.join(workspace, "closure-note.txt"), "synthetic closure");
  git(workspace, "add", "closure-note.txt");
  git(workspace, "commit", "-m", "closure");
  const closureHead = git(workspace, "rev-parse", "HEAD");
  const closureGate = f.gate(closureHead, "direct-closure-gate");
  const closureReview = f.makeReview(closureHead, head, closureGate.wrapperSha256, "direct-closure", undefined, undefined, `factual-closure:${receipt.sha256}`);
  const closure = { schemaVersion: 1, kind: "direct-edit-closure", integrated: head, head: closureHead,
    merge: closureHead, receiptSha256: receipt.sha256, pullRequest: f.url + "2", gate: closureGate.ref, handover: closureReview.handover,
    mergeReadbacks: f.pr(2, closureHead, "MERGED", closureHead).assertion,
    review: { factual: true, head: closureHead, verdict: "pass", findings: [], session: closureReview.session,
      reference: closureReview.reference, reviewProof: closureReview.proof } };
  const closed = await invoke(custody, { archiveHead: closureHead, receiptSha256: receipt.sha256, directClosure: f.save("direct-closure", closure) });
  assert.equal(closed.closureReviewProof.zeroWaiver, true);
  const sealedClosureReview = f.makeReview(closureHead, head, closureGate.wrapperSha256, "sealed-direct-closure", undefined, undefined, `factual-closure:${sealedReceipt.sha256}`);
  const sealedClosure = await sealDirectEdit({ ...common, kind: "closure", output: path.join(records, "sealed-closure.json"),
    payload: { ...closure, receiptSha256: sealedReceipt.sha256, handover: sealedClosureReview.handover },
    verification: { ...common.verification, directEditCustody: sealedCustodyRef, archiveHead: closureHead, receiptSha256: sealedReceipt.sha256 } }, verify);
  assert.equal(JSON.parse(readFileSync(sealedClosure.output)).review.reference, sealedClosureReview.reference);
  await assert.rejects(invoke(custody, { archiveHead: closureHead, receiptSha256: receipt.sha256,
    directClosure: f.save("bad-closure", { ...closure, review: { ...closure.review, factual: false } }) }), /closure evidence/);
  await assert.rejects(invoke(custody, { archiveHead: closureHead, receiptSha256: receipt.sha256,
    directClosure: f.save("bad-closure-verifier", { ...closure, handover: { ...closure.handover, verifierSha256: "f".repeat(64) } }) }), /closure evidence/);
});

test("direct-edit Task-Guided custody requires the separately approved gate inventory", async (t) => {
  const f = fixture(t, [], undefined, "receipt-only");
  const { identity, head, repo, records, change, issue } = f;
  const gate = f.gate(head, "task-direct-gate");
  const review = f.makeReview(head, identity.plan, gate.wrapperSha256, "task-direct");
  const makeAuthority = (approvedGates) => f.save("task-direct-authority", { schemaVersion: 1,
    kind: "direct-edit-authority", authorized: true, reference: "operator", orchestrator: "orchestrator", identity,
    integrated: head, verified: head, pullRequest: f.url + "1", hostConfigurationSha256: f.hostConfiguration.sha256,
    verifierSha256: sha256("fixture-review-verifier"), approvedGates, closureGates: [["npm", "test"]] });
  const custody = { schemaVersion: 1, kind: "direct-edit-custody", records, identity,
    authority: makeAuthority([["npm", "test"]]), implementationGate: gate.ref, integratedGate: gate.ref,
    implementationReview: { session: review.session, reference: review.reference, reviewProof: review.proof },
    handover: review.handover, mergeReadbacks: f.pr(1, head, "MERGED", head).assertion,
    hostConfigurationSha256: f.hostConfiguration.sha256 };
  const request = { repo, change, head, base: identity.policyRevision, plan: identity.plan, target: identity.targetRevision,
    mode: identity.mode, "expect-plan": identity.planDigest };
  const run = (c) => replayDirectEditCustody(request, { directEditCustody: f.save("task-custody", c),
    verifyHandover: f.verifyHandover, issue, pullRequest: f.url + "1", integrated: head, verified: head });
  assert.equal((await run(custody)).reviewProof.zeroWaiver, true);
  await assert.rejects(run({ ...custody, authority: makeAuthority([["npm", "run", "build"]]) }), /gate commands/i);
});

}
