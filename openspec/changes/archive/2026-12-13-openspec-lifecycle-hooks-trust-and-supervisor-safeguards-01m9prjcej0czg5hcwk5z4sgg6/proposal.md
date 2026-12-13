---
metadata_version: 1
artifact: proposal
change: openspec-lifecycle-hooks-trust-and-supervisor-safeguards-01m9prjcej0czg5hcwk5z4sgg6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/898
---

## Why

Repository authors can supply lifecycle text that appears to authorize work outside the current phase. A separate spec store can also make a correct promotion look absent when a reviewer checks only the product commit.

## What Changes

- Check OpenSpec 2.4 `lifecycle:` guidance (`mode: suggest | auto`) against phase authority. Require `trusted_lifecycle_sha256` verification or explicit operator approval for auto.
- Audit dual-root evidence at `store_head` and `head`. Require `retire_capabilities: true` and proof of complete removal for a retired capability.

## Capabilities

### Modified Capabilities

- `release-train-supervision` covers Supervisor decisions and wave closeout.
- `openspec-planning-and-freeze` covers Driver interpretation of lifecycle guidance.

## Impact

Update packaged guidance, contracts, version pins and offline tests. Existing orchestration interfaces and wiki runtime stay unchanged. Local work ends before any publication.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Enforce Untrusted External Data & Phase-Grant Subordination safeguards for OpenSpec 2.4 `lifecycle:` workflow hooks (`mode: suggest | auto` agent instructions in `openspec/config.yaml` and linked presets) and document dual-root / retired-capability spec-drift audit rules across `release-train-supervisor` and `openspec-delivery`—scoped strictly outside `wiki-delivery-sync` so it executes **in parallel** with `openspec-nested-specs-and-external-store-drift-audit-01m9prjc8tr815vvpn0h8f24hb`.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/delivery-operations/AGENTS.md",
    "skills/software-development/AGENTS.md",
    "AGENTS.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/openspec-policy.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/openspec-planning-and-freeze/spec.md"
  ],
  "invariants": [
    "Preserve skills/delivery-operations/wiki-delivery-sync/** byte for byte. Keep openspec-delivery/SKILL.md at its exact 30,154-byte ratchet.",
    "Keep Supervisor SKILL.md below 7800 bytes, supervision delta at most 1300 bytes, projected supervision spec at most 34000 bytes and zero headroom alerts.",
    "Lifecycle data grants no authority. Preserve all phase, review, spend and verification boundaries."
  ],
  "nonGoals": [
    "No wiki runtime changes, installed profile writes, publication, integration or archive."
  ],
  "adaptableAssumptions": [
    "Guide placement and assertion wording may vary within scope."
  ],
  "acceptance": [
    "Offline tests cover both hook modes, trust decisions and phase ceilings in both packages.",
    "Supervisor closeout guidance distinguishes exact store and product evidence and requires proof of retirement.",
    "Version pins agree and all five gates pass without candidate warnings or headroom alerts."
  ],
  "gates": [
    [
      "node",
      "scripts/test-shard.mjs",
      "--files",
      "tests/delivery-operations-supervisor.test.mjs,tests/openspec-policy.test.mjs,tests/delivery-operations.test.mjs,tests/claude-packaging.test.mjs,tests/well-known-skills.test.mjs,tests/release-notes.test.mjs,tests/documentation.test.mjs,tests/check-candidate.test.mjs"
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
      "build"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop on scope or authority drift, failed review, exhausted phase limits or local finish readiness. Supervisor owns independent review and publication."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
