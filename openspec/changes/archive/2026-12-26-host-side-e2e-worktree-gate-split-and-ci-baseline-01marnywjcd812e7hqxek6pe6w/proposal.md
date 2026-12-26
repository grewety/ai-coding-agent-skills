---
metadata_version: 1
artifact: proposal
change: host-side-e2e-worktree-gate-split-and-ci-baseline-01marnywjcd812e7hqxek6pe6w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1043
---

# Verify browser gates before integration and attribute CI failures

## Why

A Driver confined to workspace-write cannot reliably start a loopback server. Deferring browser checks until main makes the first useful failure arrive after integration. A red CI job alone also cannot tell the Supervisor which failures the change introduced.

## What Changes

Split the existing verification block by owner. The Driver runs sandbox-safe checks. The Supervisor runs declared browser and preview gates against the same candidate as independent review and returns failures for a bounded fix before publication. Compare CI evidence at each head with the pinned base and require a recorded disposition for eligible existing debt.

## Capabilities

### Modified Capabilities

- `release-train-supervision` gains verification ownership, evidence freshness and CI attribution requirements.

## Impact

The Supervisor prompt module, two references and supervisor tests own the behavior. Preserve existing prompt transport and handover formats. Synchronize release and documentation companions only. Reserve the current spec for authorized promotion. Reconcile shared Wave 14 pins at finish.

Phase 1 stops uncommitted at plan-ready for Supervisor charter-v1 review. The contract describes a prospective local outcome requiring separate approval and a bounded grant. Stop on drift, missing custody, unclear authority or exhausted limits. Retain the lower remaining ceilings across all turns, up to 120 minutes, 12 reviews, 20 packets, four rounds and 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make pre-integration verification explicit for sandboxed Drivers and host Supervisors and distinguish regressions from proven base failures.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/driver-prompt.mjs",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/dispatch.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "openspec/specs/release-train-supervision/spec.md"
  ],
  "invariants": [
    "Preserve workspace-write containment, prompt limits, private transport and reviewed planning bytes.",
    "Block push and merge without all declared host passes and independent review on the exact candidate.",
    "Always block regressions. Require identical base reproduction and a documented disposition before allowing existing debt."
  ],
  "nonGoals": [
    "No CI runner, live host execution, protected Git operations, external runs or installed profile changes.",
    "Leave wiki-delivery-sync and tests/delivery-operations-briefs.test.mjs to the sibling change."
  ],
  "adaptableAssumptions": [
    "Internal helper names and evidence representation may vary while preserving deterministic results and legacy callers."
  ],
  "acceptance": [
    "Validate and render both tiers and document parallel host checks, fix turns and renewed exact-head verification.",
    "Compare base, candidate and integrated failures separately and defer only policy-permitted out-of-scope matches with exact spec lines.",
    "Prove prompt safety and comparison outcomes with isolated unit tests and synchronize Supervisor 1.30.0 and delivery-operations 1.47.0 companions."
  ],
  "gates": [
    ["node", "--test", "tests/delivery-operations-supervisor.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs", "tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": { "commits": true, "stop": "finish-ready" },
  "budgets": { "minutes": 120, "corrections": 3 }
}
```
