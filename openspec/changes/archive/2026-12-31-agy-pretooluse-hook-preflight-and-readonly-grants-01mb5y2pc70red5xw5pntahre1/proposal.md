---
metadata_version: 1
artifact: proposal
change: agy-pretooluse-hook-preflight-and-readonly-grants-01mb5y2pc70red5xw5pntahre1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1280
---
# Prevent AgY permission stalls before launch

## Why

Issue #1280 reports that AgY 1.6.7 can wait indefinitely for scopeless confirmations even with automatic approval enabled. Headless reviewers also inherit global hooks and receive unsupported grant names.

## What Changes

- Explain interactive and zero-touch readiness without executing or changing host configuration.
- Refuse unsafe or unverifiable AgY launches before terminal changes or review spawn.
- Limit review grants to recognized actions and isolate existing tests from operator profiles.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` applies the actual launch mode to portable rotation and plain terminals.
- `delivery-wiki-readiness` defines static inspection, precedence and advisory doctor checks.
- `delivery-wiki-onboarding` exposes sanitized JSON and report guidance.
- `worktree-readonly-review` checks inherited hooks and limits scratch grants.

## Impact

Existing CLI syntax and non-AgY routes remain compatible. AgY launches with unrecognized hook programs can now stop. No dependency or profile migration is required. Synchronize wiki-delivery-sync and @grewety/delivery-wiki from 1.46.0 to 1.47.0 and the delivery-operations plugin from 1.64.1 to 1.65.0.

## Goal Contract

Only uncommitted drafts under `openspec/changes/agy-pretooluse-hook-preflight-and-readonly-grants-01mb5y2pc70red5xw5pntahre1/**` and the private handover are authorized. The following scope mirrors the brief for later work. Current specs change only at authorized synchronization. Brief ceilings are 120 minutes, 12 reviews, four rounds and 20 packets with unlimited budget mode subject to repository policy. Three corrections are proposed for the local contract.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Detect AgY approval stalls before launch, explain both modes privately and preserve sandboxed read-only reviews across supported hosts.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe-host.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/session-rotation.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "scripts/AGENTS.md",
    "scripts/readonly-review-env.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-fixture.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-briefs-intake.test.mjs",
    "tests/delivery-operations-supervisor-helpers.mjs",
    "tests/delivery-operations-supervisor-runner-recovery.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-fleet-status.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/run-readonly-review.test.mjs",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-readiness/spec.md",
    "openspec/specs/delivery-wiki-onboarding/spec.md",
    "openspec/specs/worktree-readonly-review/spec.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-reviewer.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Inspect both applicable canonical homes without execution, mutation, links, special files, reads beyond 64 KiB per file or disclosure of host data. Require whole-command and whole-body allowlisting.",
    "Validate before exemptions. Blocked outranks indeterminate then ready. Only missing passive AgY skips. Doctor remains advisory and launches enforce their emitted mode.",
    "Preserve terminal custody, sandbox and checkout checks, valid grants only, offline fixture isolation, package boundaries and all size limits."
  ],
  "nonGoals": [
    "Leave wiki.mjs, session-rotation-adapters.mjs, scripts/run-readonly-review.mjs, scripts/limits.json, release-train-supervision and A1 Stall Guard unchanged.",
    "No vendor remediation, installed profile changes, external runs, publication or protected finish."
  ],
  "adaptableAssumptions": [
    "Internal helper boundaries and synthetic filesystem fixtures may vary within scope while preserving portable package isolation and identical classifications."
  ],
  "acceptance": [
    "Match the four delta specs across JSON, report, doctor, both launch APIs, all three adapters and host review with positive and negative dual-home fixtures.",
    "Prove zero unsafe launches, hook execution, mutations, private data leakage or ambient profile reads. Verify restart custody without PID reuse.",
    "Synchronize documentation, package pins and tests. Verify projected spec and source limits and distinguish local evidence from Linux, macOS and Windows CI."
  ],
  "gates": [
    ["node","--test","tests/delivery-operations-env-probe.test.mjs","tests/delivery-operations-briefs.test.mjs","tests/delivery-operations-briefs-intake.test.mjs","tests/delivery-operations-supervisor-runner-recovery.test.mjs","tests/delivery-operations.test.mjs","tests/delivery-operations-portfolio.test.mjs","tests/run-readonly-review.test.mjs","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs","tests/release-notes.test.mjs","tests/wiki-bootstrap-installers.test.mjs","tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop at phase1-draft after validation and private handover. Require separate approval and grant before execution. Stop on material drift, failed gates, ambiguous custody or exhausted ceilings."
  },
  "budgets": {"minutes": 120, "corrections": 3}
}
```
