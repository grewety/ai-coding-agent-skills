---
metadata_version: 1
artifact: proposal
change: autopilot-direct-custody-and-pr-shift-left-01m8nema6ank17t6e64azwtd3c
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/114
---

# Proposal

## Why

Direct-edit releases still require manual custody assembly and legacy bootstrap dispositions, while duplicate review attachments and incomplete PR readback add cost and delays. Provide a verifiable standard path and shift optional local review before PR creation.

## What Changes

- Seal and replay schema 2 direct-edit custody, checkbox-only completion and optional reviewed PR-fix lineage from retained exact-revision evidence; use a clean detached candidate snapshot when this repository changes its own delivery or reviewer scripts.
- Deduplicate review attachments, automate separate detached reviewer workspaces with non-destructive quarantine, and expose expected cost settlement in preflight.
- Support gh 2.45 check pagination, required versus optional check settlement, unresolved review-thread readback and optional local pre-PR scanning. Synchronize package versions and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `lossless-closeout-evidence`: direct-edit custody and schema 2 receipt sealing and replay.
- `contained-independent-review`: attachment deduplication and detached workspace lifecycle.
- `delivery-preflight-and-parity`: cost settlement, PR observation and pre-PR local hooks.

## Impact

The two portable skill packages, marketplace, current specifications, tests and affected contributor and operator documentation change. Existing exclusive worker custody remains supported. No installed profile is updated before merge; protected finish, publication and integration require separate authority.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver first-class schema 2 direct-edit custody, efficient detached review and portable read-only PR observation with optional pre-PR local review.",
  "scope": ["skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review", ".claude-plugin/marketplace.json", "README.md", "AGENTS.md", "skills/software-development/AGENTS.md", "skills/autonomous-ai-agents/AGENTS.md", "docs", "openspec/specs", "tests"],
  "invariants": ["Keep skill packages at most 50 files, scripts at most 65536 bytes and promoted current specs at most 63488 bytes; keep both low-touch-policy.mjs copies byte-identical.", "Preserve separate reviewer workspace, exact-SHA candidate, gate, review and integrated-main custody, fail-closed cost settlement and required-check enforcement.", "Keep pr-watch strictly read-only; pause finish on unresolved review threads or nonzero required checks and never resolve false positives automatically.", "Use the same unmodified Hermes scanner and negative controls on baseline and candidate; candidate adds no findings, severity or occurrences."],
  "nonGoals": ["Automatically ignore or resolve SAST or Deep-Review false positives without an explicit operator Decision Card.", "Modify run-implementer.mjs worker adapters.", "Publish, integrate, update installed profiles or close issues under local implementation authority."],
  "adaptableAssumptions": ["Use existing direct-edit replay and existing task-completion and PR-fix proof mechanisms where they retain their security boundaries; helper placement and fixture layout may adapt within scope."],
  "acceptance": ["Standard finish readiness and protected finish can seal and replay schema 2 direct-edit authority, custody, closure and receipt without exclusive worker checkpoints or bootstrap waivers, including checkbox-only task completion and optional reviewed PR-fix lineage, with exact gate, detached zero-waiver review and merged-main evidence.", "A clean detached candidate snapshot supplies self-hosted delivery and reviewer scripts; profile update remains post-merge and separately authorized.", "Review preparation deduplicates overlapping attachments, reports them and automatically provides a separate clean detached workspace with non-destructive quarantine; preflight reports pinned reviewer cost settlement.", "gh 2.45-compatible pr-watch verifies paginated checks, handles optional SKIPPED and NEUTRAL without weakening required checks, reports unresolved GraphQL review threads, and offers optional authorized pre-PR local SAST/review hooks.", "Synchronize delivery and openspec-development 1.14.9, reviewer 0.29.7 and autonomous-orchestration 1.19.7 with affected documentation and tests; promote the deltas, pass all gates and detached independent exact-candidate review with zero findings and waivers."],
  "gates": [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "test"], ["npm", "run", "build"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "After separate exact approval and local grant, stop at verified local finish readiness, material drift, missing proof, failed gates or exhausted authority; protected finish and profile sync require separate authorization."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
