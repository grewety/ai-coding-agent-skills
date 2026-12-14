---
metadata_version: 1
artifact: proposal
change: wave-drift-c66edf00fbe660a492c3-01m9rxjq006hv58mxz3kg3w300
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/966
---

## Why

A process running as the operator can replace both a decision and its local checksum. Today wiki-check accepts a nonempty proof object after structural and revision checks. That can give an operator a clean report for a forged approval or revocation.

## What Changes

For a locally bound intake brief with a retained decision, reconstruct the reviewed tuple from the brief body and bound snapshot. Share canonical payload and proof verification for approved and revoked records while keeping readAdmission approval-only. Report unavailable verification, including required live GitHub evidence, as an intake-admission failure. Keep structural checks for unbound vaults and legacy briefs.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `external-contribution-intake` clarifies offline proof verification and its boundary with live admission.

## Impact

Wiki Delivery Sync owns the local check. Update the wiki skill, CLI and scaffold to 1.32.1 and the delivery-operations plugin to 1.40.1 with matching guidance and existing offline tests. No record migration or new trust source is required.

Step A ends at one validated draft commit and private handover for independent charter review. Implementation requires accepted review, exact Goal-First approval and a separate bounded grant. Allow at most 120 minutes, 4 corrections, 12 reviews and 20 packets cumulatively. The integrated token, round and attempt ceilings apply even under the brief's unlimited spending setting.

## Goal Contract

<!-- openspec-goal-contract is defined by the single fenced JSON block below. -->
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make offline wiki-check reverify retained approvals and revocations against current trusted policy, evidence and operator proof while preserving structural checks for unbound vaults and legacy briefs.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "tests/wiki-issue-intake.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs"
  ],
  "invariants": [
    "Verify the latest canonical decision and method-specific proof afresh. Fail closed on missing verification and keep revocation non-authorizing.",
    "Keep checks local and read-only. Preserve live admission, private evidence, operator-only writes and separate grants.",
    "Keep 40 wiki files, scripts below 46000 bytes and pin-only edits to wiki SKILL.md and root AGENTS.md with zero byte growth.",
    "Respect 120 minutes, 4 corrections, 12 reviews and 20 packets cumulatively with integrated token, round and attempt ceilings."
  ],
  "nonGoals": [
    "No new suites, dependencies, CI, current spec edits, Supervisor or OpenSpec Delivery changes, profile changes, live operations, publication or integration."
  ],
  "adaptableAssumptions": [
    "The existing verifier can be shared by separating proof validation from admission. Helper boundaries and fixture construction may change within scope."
  ],
  "acceptance": [
    "A bound manual brief with authentic Ed25519 or bridge approval or revocation passes the proof check. A revocation never admits the brief. Recomputed file digests cannot hide false proofs, payload drift or stale revisions.",
    "Report intake-admission on missing bound evidence, mismatched runtime, policy or key, unavailable path evidence and retained decisions requiring live GitHub checks. Keep clean unbound, undecided and ordinary legacy controls.",
    "Exercise the failure and success matrix in delivery-operations-briefs.test.mjs. Synchronize wiki 1.32.1 and delivery-operations 1.40.1 distribution, guides and assertions. Verify byte limits, inventory, gates and independent exact-candidate acceptance."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "After exact approval and separate bounded grant, stop at local finish readiness or earlier on drift, missing evidence, uncertain custody, governance decisions or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
