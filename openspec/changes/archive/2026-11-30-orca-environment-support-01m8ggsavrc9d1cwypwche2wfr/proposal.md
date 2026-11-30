---
metadata_version: 1
artifact: proposal
change: orca-environment-support-01m8ggsavrc9d1cwypwche2wfr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/118
---

# Proposal

## Why

Supervisors need an explicitly selected Orca route for terminal-based Driver supervision while preserving the existing Herdr and Direct-CLI boundaries. Installed software and visible panes alone cannot establish that the route is safe to use.

## What Changes

- Add portable Orca CLI resolution and a fail-closed Driver adapter, with explicit bindings, request reconciliation, identity checks and independently qualified monitoring and native approval surfaces.
- Document host qualification and read-only inspection when a live route cannot be proved. Preserve Direct-CLI worker execution and require separate qualification before advertising Orca worker interaction.
- Add fixture coverage, update current specifications and affected package inventories and versions.

## Capabilities

### Modified Capabilities

- `release-train-supervision`: Explicit Orca selection, bound request delivery, monitoring and recovery.
- `contained-independent-review`: Preserve the independent worker boundary when running from an Orca environment.

## Impact

This changes the two named skill packages, their ownership documentation, the operations guide, marketplace inventory, tests and current specifications. It does not install or patch Orca, modify profiles, publish, or grant a live action. Existing qualified routes remain available. The host observation that Orca is not running is evidence about this host, not a portable qualification.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Support explicit Orca selection for terminal-based Driver supervision with a qualified route or fail-closed read-only inspection, while preserving the Direct-CLI worker boundary.",
  "scope": ["skills/delivery-operations/release-train-supervisor", "skills/delivery-operations/AGENTS.md", "skills/autonomous-ai-agents/autonomous-implementation-review", "skills/autonomous-ai-agents/AGENTS.md", "docs/delivery-operations.md", "docs/openspec-installation.md", "docs/claude-installation.md", "docs/worker-runtime.md", "docs/openspec-workflow.md", "docs/claude-reviewer.md", ".claude-plugin/marketplace.json", "README.md", "AGENTS.md", "openspec/specs/release-train-supervision", "openspec/specs/contained-independent-review", "tests/orca-environment-support.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs"],
  "invariants": [
    "Selection is explicit; environment hints, tab titles and hooks do not establish identity or authority. Missing or conflicting bindings block sends and never silently fall back or duplicate a Driver.",
    "Preserve phase grants, approvals, sandbox, reviewer restrictions, scope, budgets and deadlines. Native tasks.md is the sole mutable task authority.",
    "Use supported Orca interfaces and treat hook transport as an upstream dependency. Distinguish transport acknowledgment from native request and phase acceptance; reconcile ambiguous submissions by request identity.",
    "Require independently qualified one-shot monitoring and same-session native approval and denial before live dispatch or interaction. Rediscover stale handles and verify ownership before sending.",
    "Keep Direct-CLI workers available and require separate qualification before advertising Orca same-session worker interaction. Do not claim a live pilot where host capabilities are unproved.",
    "Keep tracked files free of private host paths and credentials; preserve package limits and identical low-touch policy copies. Preserve the separately active macOS qualification work.",
    "Changes to docs/openspec-installation.md, docs/claude-installation.md, docs/worker-runtime.md and docs/openspec-workflow.md are limited to mechanical version-pin synchronization.",
    "Change only the paired version pin on line 3 of docs/claude-reviewer.md, preserving the separate macOS qualification paragraph and all other prose. Change only the release-train-supervisor files array in tests/well-known-skills.test.mjs, preserving all other inventory assertions."
  ],
  "nonGoals": ["Install or patch vendor hooks, alter hook trust or approvals, replace Herdr, require a multiplexer, change Direct-CLI worker execution, or claim support for unqualified clients and hosts.", "Push, open a pull request, change installed profiles or touch another change's owned paths beyond the explicitly admitted mechanical companion."],
  "adaptableAssumptions": ["A live Orca pilot is conditional on a running host with demonstrable capabilities; otherwise document the observed limitation and provide read-only inspection."],
  "acceptance": [
    "Verify resolution, explicit selection, conflicting identities, retry reconciliation, duplicate prevention, monitoring and native approval failure cases with fixtures.",
    "Qualify a bounded WSL Codex pilot only if the host can prove every brief capability without forbidden GUI startup; otherwise record the host observation and keep live dispatch unqualified.",
    "Synchronize package versions, documentation and current specifications; retain exact candidate gates, security comparison and independent zero-waiver review before checkbox-only acceptance and local finish readiness."
  ],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "Stop at local finish readiness, material drift, unqualified required evidence, unresolved findings, exhausted authority, or a separately authorized publication boundary."},
  "budgets": {"minutes": 30, "corrections": 2}
}
```
