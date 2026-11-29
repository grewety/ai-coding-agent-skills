---
metadata_version: 1
artifact: proposal
change: delivery-preflight-codex-qualification-and-closeout-hardening-01m8khys05r8g50b0zxz31zqbd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/104
---
# Proposal

## Why

Recent delivery attempts exposed avoidable qualification failures, oversized review receipts and late packaging and closeout failures. Detect these problems earlier and make closeout evidence reproducible without weakening independent review or custody.

## What Changes

- Repair schema-4 Codex 0.172.0+ implementer qualification while preserving all existing containment and live qualification controls.
- Admit explicitly authorized direct-edit closure only with exact candidate, merge, review and integrated-gate evidence; never fabricate protected-finish checkpoints.
- Bind correction receipts by canonical SHA-256 while retaining full correction data and offline verification.
- Add a fast local preflight for script sizes, package counts, review packet costs and Hermes environment readiness; add bounded all-check settlement to PR watch and a deterministic live Pages parity verifier.
- Supply positive and negative tests, synchronized documentation and affected package and plugin version bumps.

## Capabilities

### New Capabilities
- `delivery-preflight-and-parity`: local feasibility and live distribution byte-parity checks.

### Modified Capabilities
- `exclusive-worker-runtime`: Codex qualification compatibility without relaxing admission.
- `contained-independent-review`: compact correction binding with full offline replay.
- `lossless-closeout-evidence`: explicitly authorized direct-edit custody and consolidated check settlement.

## Impact

The delivery and orchestration skill packages, their shared contracts, tests, root scripts and installation/workflow documentation are affected. Existing evidence and older pinned workflows must remain verifiable; any new receipt format needs explicit versioned compatibility and fail-closed mixed-schema handling. No profile modification, paid run, publication, integration or implementation is authorized by this planning request. Approval and bounded execution are separate decisions; protected finish remains separately authorized.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver qualified Codex execution, evidence-bound direct-edit custody, compact correction receipts, fast local preflight, settled PR checks and deterministic Pages byte parity with complete verification and synchronized packages.",
  "scope": ["AGENTS.md", "README.md", ".claude-plugin/marketplace.json", "docs", "scripts", "skills/AGENTS.md", "skills/software-development", "skills/autonomous-ai-agents", "tests", "openspec/specs"],
  "invariants": ["Preserve exact SHA binding, zero-waiver coverage, selected proof levels, offline replay and historical receipt compatibility; fail closed on missing or conflicting evidence.", "Require explicit operator authorization and exact review and integrated gate hashes for direct-edit custody; never fabricate protected-finish checkpoints.", "Every changed or packaged script is at most 65536 bytes and each affected skill has at most 50 packaged files; preserve complete functional packages and shared module parity.", "Parity fails on missing files, non-200 responses or byte differences; retain bounded retries and no implied live authority."],
  "nonGoals": ["Modify installed profiles, publish, merge, close issues or perform paid and external runs without their separate authority.", "Weaken qualification, process containment, review coverage or protected finish."],
  "adaptableAssumptions": ["Module placement and consolidation may change within scope while preserving public interfaces, complete package behavior and the stated size bounds."],
  "acceptance": ["Positive and negative fixtures cover all five functional areas, legacy compatibility, exact evidence and limit boundaries.", "Verify both complete packaged inventories and script sizes, preflight timing on a documented comparable runner, documentation and plugin version consistency, and baseline versus candidate Hermes v16 findings.", "Pass the listed local gates and independent exact-candidate review; separately authorized live Pages and qualification probes remain separately evidenced."],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "Stop at verified local finish readiness, missing evidence, unqualified role or scanner, material drift, or exhausted authority; protected finish and external runs require separate grants."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
