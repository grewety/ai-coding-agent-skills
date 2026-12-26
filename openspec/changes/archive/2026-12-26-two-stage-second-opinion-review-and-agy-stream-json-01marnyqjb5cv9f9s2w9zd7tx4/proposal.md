---
metadata_version: 1
artifact: proposal
change: two-stage-second-opinion-review-and-agy-stream-json-01marnyqjb5cv9f9s2w9zd7tx4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1049
---

# Cross-family second opinions and static AgY streaming

## Why

A fallback can recover from an unavailable model, but it does not assess a completed review. Operators currently have to carry findings between reviewers and reconcile conflicting verdicts by hand. Static AgY qualification can also reject a large packet before the streaming adapter sees it because it counts the prompt against the command-line limit.

## What Changes

- Let a pinned candidate host request a second opinion on every packet. Check independence against the implementer and primary model before exposing any packet.
- Supply the exact candidate and structured primary findings to a fresh reviewer. Retain both decisions and their evidence in a replayable result that keeps every blocker.
- Use the existing AgY stream protocol for static qualification and invocation, including large prompts. Keep tool denial and exact prompt approval.
- Preserve the default single-stage workflow and its receipts. Update tests, operator guidance and all three affected bundles.

## Capabilities

### Modified Capabilities

- `contained-independent-review` gains two-stage candidate review and a consistent static AgY transport.

## Impact

The review skill, OpenSpec delivery tooling and Supervisor guidance change together. Role readers validate the pinned second reviewer and estimates include both launches. The candidate request carries the independently verified implementer family. Offline verification rebuilds both invocation fingerprints and reconciles their shared reservation. Hosts opt in explicitly. A second review consumes additional time and tokens within the original limits. The Driver must stop if either stage cannot be qualified or funded.

## Authority

Phase 1 ends at an uncommitted plan for Supervisor charter-v1 review. The contract below describes proposed local implementation after separate approval and a bounded grant. It grants no writes by itself. Current-spec promotion belongs to authorized finish.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver opt-in cross-family second opinions for sealed candidate packets and remove the static AgY prompt size dependency on argv.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-adapters.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-receipt.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-runtime.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-schemas.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-preflight.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-spend.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/low-touch-policy.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/agent-role-config.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md",
    "skills/software-development/openspec-delivery/scripts/low-touch-policy.mjs",
    "skills/software-development/openspec-delivery/scripts/agent-role-config.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-status.mjs",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/AGENTS.md",
    "docs/openspec-operator-runbook.md",
    "docs/openspec-review-configuration.md",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    "tests/agent-setup.test.mjs",
    "tests/delivery-preflight.test.mjs",
    "tests/low-touch-review.test.mjs",
    "tests/low-touch-delivery.test.mjs",
    "tests/review-direct-receipts.test.mjs",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "tests/review-direct-fixture.mjs",
    "tests/review-direct-runtime.test.mjs",
    "tests/review-candidate.test.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/delivery-operations/AGENTS.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "docs/delivery-operations.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/contained-independent-review/spec.md"
  ],
  "invariants": [
    "Require three verified distinct model families and qualified read-only runtimes for two-stage review.",
    "Bind both reviews to identical candidate bytes. Preserve each verdict and all blockers through offline replay.",
    "Enforce existing proof, authentication, denial, schema, settlement and cumulative spending limits across both stages.",
    "Keep prompts and findings out of argv and preserve single-stage and pinned fallback behavior.",
    "Bind request.implementerFamily to the independently pinned requestSha256 and both ordered runtime identities to scopeSha256. Recheck all three families on replay.",
    "Keep Stage 2 coordination entirely in existing pinned review scripts. Preserve both runtime inventories and historical verification paths.",
    "Reserve two distinct invocations per packet on one ledger. Keep both copies of each shared helper byte-identical and every affected skill script below 50000 bytes and 900 lines."
  ],
  "nonGoals": [
    "No automatic retries, expanded tool access, live pilots, publication or changes to wiki sync and sibling delivery tests.",
    "No changes to independent review policy, existing approval authority or historical receipts."
  ],
  "adaptableAssumptions": [
    "The static command bound can cover fixed arguments alone when prompt approval and stdin bytes are verified separately."
  ],
  "acceptance": [
    "Mocked reviews reject family collisions and prove the second reviewer receives the exact packet and validated first findings.",
    "A blocker at either stage survives merge. Missing, altered or over-budget evidence cannot pass.",
    "A tool-denied AgY child receives more than 131072 bytes via stream-json stdin and returns a verified response.",
    "Verify one sealed receipt per single-stage packet or exactly two ordered stage receipts per opted-in packet. Preserve identical findings by packet, stage and ordinal.",
    "Replay a retained isolated AgY launch with its historical fingerprint and reject downgraded new evidence. Test independent authentication and unsupported review modes.",
    "Skill and bundle versions, operator guidance and packaging checks agree.",
    "Offline replay reconstructs Stage 2 stdin or file bytes and both invocation fingerprints. Reject changed family, findings, stage, session or runtime and retain unresolved spend.",
    "Role bindings accept valid second opinions. Estimates and reservations count two invocations per packet and reject invalid pins and budget overruns.",
    "Admit Claude primary with AgY second only after verifying ordered nativeQualifications against both runtimes and authentication settings. Reject missing or mismatched Stage 2 command denial before either launch.",
    "Prepare each AgY stage against approved base prompt digests. For AgY Stage 2 pin secondOpinionTemplate, derive the final digest from verified primary evidence, check actual stdin and input limits before launch and reproduce it offline. Reject altered inputs.",
    "Keep --mode plan exclusive to staticAgyArgv. Verify packet launches omit it, version 2 preserves --continue=false, --conversation= and configured --effort, and both version 1 authentication variants replay with unchanged capabilitySha256.",
    "Reject --probe and --probe-check for secondOpinionReviewer hosts before runtime discovery or spend. Pass both runtime inventory suites without editing them."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/review-direct-runtime.test.mjs",
      "tests/review-candidate.test.mjs",
      "tests/delivery-runtime.test.mjs",
      "tests/implementer-runtime.test.mjs",
      "tests/agent-setup.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/low-touch-review.test.mjs",
      "tests/low-touch-delivery.test.mjs",
      "tests/review-direct-receipts.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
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
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
