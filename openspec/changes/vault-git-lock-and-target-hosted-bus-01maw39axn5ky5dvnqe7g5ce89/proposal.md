---
metadata_version: 1
artifact: proposal
change: vault-git-lock-and-target-hosted-bus-01maw39axn5ky5dvnqe7g5ce89
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1111
---

# Serialize vault writes and require durable wave closeout

## Why

Projects sharing a primary checkout can see one another's unfinished edits. Terminal wakeups can disappear, and a signed launch settlement alone cannot prove that the retrospective ran. Wave A gives the receiving host custody of both its Git writes and durable messages.

## What Changes

- Serialize brief mutations under a short per-vault lock on Linux, macOS, Windows and mixed Windows/WSL2 hosts.
- Add close-wave and claim-wave CLI routes that enforce Option D through the same checks as programmatic callers.
- Add inbox-submit, inbox-drain and broadcast-release to the wiki CLI. Keep GitHub issue and PR intake separate from the bus.

## Capabilities

### New Capabilities

None declared in this planning scope.

### Modified Capabilities

None declared. The brief explicitly selects `skip_specs: true` for this tooling change.

## Impact

scope_specs: none

Phase 1 permits only uncommitted drafts under `openspec/changes/vault-git-lock-and-target-hosted-bus-01maw39axn5ky5dvnqe7g5ce89/` and the private checkpoint. With no native deltas, use Task-Guided execution as in #1103. The descriptive Goal Contract records prospective local authority only. Require accepted Supervisor charter-v1 review, exact plan approval and a separate bounded `approve and run` grant before implementation or commits. Stop on material drift, uncertain custody, missing evidence or exhausted authority.

The two packages are exclusive implementation paths. Remaining scope entries are mechanical companions only. Reserve tests/fixture-shards.json solely for required registration of new top-level suites. Use existing suites and their imported fixtures. Limit helper changes to private test state, guarded writes, key preservation and recap evidence. Preserve existing CLI flags and explicit commit consent. No external runs or publication.

Apply the tighter remaining ceilings across 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes.

## Review charter

```json
{
  "charter": {
    "clauses": ["Vault ownership and recovery", "Complete recap before successor claim", "Untrusted target-hosted delivery", "Bounded replay-safe credits and portable distribution"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Planning only. No spec edits, implementation, commits or publication."
    ],
    "tasks": ["1.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Shared vaults serialize authorized brief commits, deliver durable target-hosted messages and require verified wave closeout before continuation.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync",
    "skills/delivery-operations/release-train-supervisor",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/feedback-loop.mjs",
    "tests/wiki-brief-grooming.mjs",
    "tests/wiki-issue-intake.mjs",
    "tests/wiki-review-gates.mjs",
    "tests/delivery-operations-workflows.mjs",
    "tests/delivery-operations-fixture.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/fixture-shards.json"
  ],
  "invariants": [
    "Only the native target writes Git. Preserve independent write grants, clean checkout checks, wiki-check and exact --only commits.",
    "Treat every envelope and GitHub input as untrusted. Neither supplies authority, paths, commands or grant changes.",
    "Retain wave-train.pause, decision gates, grant signatures, digests, revocation, expiry, live checks and signed recovery."
  ],
  "nonGoals": [
    "No openspec/specs edits, new test shards, cross-host Git, automatic installs, protected finish, live relay or release."
  ],
  "adaptableAssumptions": [
    "Helper boundaries and fixture placement may change within scope. Preserve public imports, preview semantics and package isolation."
  ],
  "acceptance": [
    "Concurrent projects serialize brief-new, brief-move and brief-ship. Recover only proven stale owners and leave unrelated files intact.",
    "close-wave validates evidence, shipment and complete recap.json before atomic settlement. claim-wave blocks incomplete or altered predecessors.",
    "A rotated Supervisor closes with the original private claimant key, fresh live checks, pinned extension history and verified launch evidence. Missing or wrong keys block ordinary close.",
    "Both never_launched and launched waves with no shipments retain seven answers and evidence-bound drift and ROI rationales before continuation.",
    "Resolve friction_key by frontmatter, retained intake, bus journal, then normalized slug or title across now, next, later and shipped. Persist the key on new Later briefs and grant no credit for ambiguity.",
    "Drain verifies complete envelopes before Git, deduplicates all four lanes and bounds authorized extensions to +3 waves and +3 hours per unique key and +12 of each per day. Release metadata round-trips atomically.",
    "Verify portable bundles, version parity, existing suite coverage and no new headroomAlerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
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
      "node",
      "scripts/validate-openspec-metadata.mjs",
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
