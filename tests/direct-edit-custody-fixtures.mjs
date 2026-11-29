import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { sha256 } from "../skills/software-development/openspec-delivery/scripts/evidence-retention.mjs";
import { replayDirectEditCustody } from "../skills/software-development/openspec-delivery/scripts/protected-finish.mjs";
import { verifyReceiptEvidence } from "../skills/software-development/openspec-delivery/scripts/change-guard.mjs";

export function registerDirectEditTests({ test, fixture, git }) {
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
