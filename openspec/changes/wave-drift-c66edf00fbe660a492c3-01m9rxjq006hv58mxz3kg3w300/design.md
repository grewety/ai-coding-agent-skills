---
metadata_version: 1
artifact: design
change: wave-drift-c66edf00fbe660a492c3-01m9rxjq006hv58mxz3kg3w300
---

## Context

checkBriefs currently passes only frontmatter to inspectLocalIntake. The admission writer also includes the parsed Markdown body in reviewed_brief_sha256. recordState checks canonical file bytes, digest and ledger consistency, but a matching ledger alone cannot authenticate the decision.

## Goals / Non-Goals

Authenticate local records on every check. A clean report describes retained evidence only. Keep live source confirmation, ADR 006 actor and hold checks, promotion, wave selection, dispatch and operator writes unchanged.

## Decisions

### Resolve the same inputs as the writer

Pass the body from the same parseFrontmatter call alongside data. Preserve admissionRoots resolution, structural pin checks and legacyAbsence. Without both local intake and intake-runtime.json retain structural behavior. With both, keep boundSnapshot and source identity checks even before a decision exists. A digest-only readSnapshot would skip project and change binding. Reject missing or mismatched snapshots and incomplete record/ledger pairs. If recordState finds neither decision nor ledger, finish existing checks without requiring operator credentials.

For a retained decision, supply admissionTuple with the resolved roots, exact brief data and a source containing the parsed body and bound snapshot. Require the manual source reference to match. Manual evidence contributes no additional candidate paths, so use empty paths and comments and classify the declared scope normally. Do not fetch a source file from an untrusted brief. The tuple revalidates runtime and module pins, PROJECT.md, operator configuration, policy, evidence, optional analysis and security paths.

Fail offline for a retained github-issue-<n> decision regardless of method and for github-approver regardless of origin. Do not invoke gh or trust cached comments. A PR snapshot lacks the live comparison paths used by pullSnapshot. If those paths cannot be independently reconstructed, report unavailable verification for that retained decision. Never substitute empty paths or values copied from the record. A valid local revocation can still block admission during a provider outage.

### Separate authenticity from authority

Extract a small shared reader around the existing recordState, decisionPayload, canonical comparison, drift reporting and verifyDecision code. Use one consistent record and latest ledger observation for verification. Restrict status to approved or revoked. Reconstruct the expected payload with that status, verified actor and method, latest revision and timestamp, current tuple and independently derived security acknowledgment. The writer carries forward the approved path acknowledgment when revoking. Reject any discrepancy or unavailable path binding. Verify the exact proof schema and Ed25519 signature or pinned gateway ledger signature over proof and payload digest with matching card, option and channel/responder bindings.

Keep readAdmission's approved-only guard and return shape. Expose a separate read-only verification path for wiki-check without an admission override in caller options. Accepting authentic revocation evidence grants nothing. Convert failures to the existing intake-admission finding without printing private content. Recompute on every run.

## Verification and distribution

Update the assertions at lines 815 and 819 of `tests/wiki-issue-intake.mjs` to expect an offline `intake-admission` failure for retained GitHub approvals and revocations on issues and PRs. Preserve the live admission, revocation and renewal checks.

Extend delivery-operations-briefs.test.mjs with isolated, pinned runtime and key fixtures. Start with successful manual approvals and revocations for both local methods. Mutate signatures, proof fields, status, actor, body, payload, evidence and revision. Recompute local ledger digests in forgery cases to reach proof verification. Independently break bridge ledger signatures and pairings, rotate keys, change policy, remove snapshots or ledger counterparts and repeat after success. Assert the exact brief and rule, offline GitHub and PR refusal, no writes or network, revoked admission refusal and unchanged unbound, undecided and legacy behavior.

Keep all 40 wiki files. The intake module starts at 45,358 bytes and wiki-check at 40,493. Keep each affected script below 46,000 bytes by sharing verification. Change only version pins in wiki SKILL.md (20,358 bytes) and root AGENTS.md (30,342 bytes). Synchronize wiki 1.32.0 to 1.32.1 and delivery-operations 1.40.0 to 1.40.1 across the scoped package, scaffold, marketplace, contracts, guides and tests including the CLI version regex in wiki-bootstrap-installers. Add an Unreleased bullet preserving existing release assertions. Run the Goal Contract gates and inspect final inventories.

## Risks / Rollback

A stale runtime module hash will now surface for retained decisions. Require separately verified runtime pins after upgrade. Never refresh them automatically. If regressions occur, revert the implementation and companion pins together, retain private records and treat offline reports as insufficient until verification is restored.
