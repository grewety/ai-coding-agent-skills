---
metadata_version: 1
artifact: proposal
change: low-touch-ledger-and-rebase-hardening-01m8hrnp177pxdch1rj6zchnj9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/107
---
# Proposal

## Why

Routine bounded delivery can stop for repeated approvals or consume review budget unnecessarily even when the goal and safeguards are unchanged. An explicitly adopted brief-bound path should reduce these stops while keeping review, spend and publication controls verifiable.

## What Changes

- Adopt incremental-v1 review in the root contract and introduce an opt-in brief-bound propose-to-finish-ready mode with sealed goal, scope, invariants, non-goals and ceilings. Strict validation and a zero-finding charter review precede freeze and automatic local continuation only when the frozen contract matches the brief.
- Reserve worst-case review spend before launch, settle valid reported actual cost, and bound framing/transport retries and unchanged Cycle-1 baseline resets under a separate automatic sub-allowance. Absent cost retains the reservation; malformed reported cost stops.
- Bind Goal-First approval to canonical contract content so a clean rebase with unchanged covered bytes can retain approval, while candidate reviews, gates and finish remain exact-SHA bound.
- Permit one bounded in-scope PR logic/custody remediation cycle under finish authority, with regression tests and independent review, and disambiguate duplicate checks by run identity and details URL. Escalate scope changes, safeguard weakening and false-positive dispositions.
- Add positive and negative tests, synchronize operator documentation, versions and package inventories, and preserve package file and script size limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: brief-bound local continuation, rebase-safe goal identity and bounded finish remediation.
- `contained-independent-review`: actual-cost settlement and bounded automatic retries and resets.

## Impact

Delivery and orchestration scripts, shared low-touch policy copies, tests, root contract, workflow and operator documentation, and affected skill/plugin versions change. Existing frozen approvals and non-adopting projects retain their original authority and behavior. No shared installed profile is changed. Remote publication still requires explicit finish authority; warnings cannot be silently disposed. This proposal authorizes planning only; future local execution requires the applicable separately held authority under the integrated parent.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver and verify the brief-bound local continuation, actual-cost review accounting, rebase-safe Goal Contract approval and bounded finish remediation described in this plan.",
  "scope": ["AGENTS.md", "openspec/specs", "skills/AGENTS.md", "skills/software-development/AGENTS.md", "skills/autonomous-ai-agents/AGENTS.md", "skills/software-development/openspec-next", "docs", "skills/software-development/openspec-delivery", "skills/autonomous-ai-agents/autonomous-implementation-review", ".claude-plugin/marketplace.json", "tests", "package.json", "README.md"],
  "invariants": ["Reserve worst-case review cost before launch and do not exceed held spend authority.", "Stop automatic continuation on brief scope or invariant drift or covered plan changes after freeze.", "Preserve exact candidate and gate SHA binding, zero-waiver coverage and untouched-worktree integrity for candidate, PR-fix and closure.", "Require explicit separate operator authority for remote finish publication.", "Keep the two low-touch-policy copies byte-identical and each affected package at most 50 files and each script at most 65536 bytes."],
  "nonGoals": ["Unattended remote finish publication.", "Automatic disposition or suppression of security or CI warnings without a verified code fix.", "Modify shared installed agent profiles."],
  "adaptableAssumptions": ["Existing helper placement and internal representations may change within the approved scope without weakening the specified contracts."],
  "acceptance": ["All delta scenarios, positive and negative tests, documentation and affected package versions are complete and consistent.", "Independent exact-candidate review has zero findings and zero coverage limitations.", "Strict OpenSpec and metadata validation, full tests and build pass; package size and shared-copy parity gates pass."],
  "gates": [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "test"], ["npm", "run", "build"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "Stop at verified local finish readiness or on drift, missing evidence, exhausted authority, or a failed gate requiring operator disposition; remote finish requires a separate grant."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```
