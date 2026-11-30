---
metadata_version: 1
artifact: proposal
change: macos-native-skill-qualification-01m8fg1yy53ph8jweg2vj8zns5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/116
---
# Proposal

## Why

Native Apple Silicon behavior of the released companion skills has not been established by Linux qualification. Record supported and blocked routes without treating installation as proof of execution.

## What Changes

- Qualify isolated clean-host installation and discovery, and native offline behavior, against release commit `4214628870d08fcb91f390d82e6ec9dd3a1a6a8a` (delivery 1.14.9, autonomous review 0.29.7, wiki sync 1.0.1; autonomous-orchestration bundle 1.19.7).
- Retain reproducible evidence and explicitly report missing prerequisites, failures and untested routes. A live reviewer smoke requires separate authority and credentials already provisioned on the clean host; it is not part of the $0 run.
- Preserve host profiles, existing workspaces and credentials; quarantine disposable material rather than recursively deleting it.

## Capabilities

### New Capabilities

- `macos-qualification`: Evidence-bound native Apple Silicon qualification and fail-closed reporting.

### Modified Capabilities

None.

## Impact

The change records qualification of the pinned packages on a clean Apple Silicon macOS runner (arm64, macOS 26.7.3), with the resulting verdict reflected in the macOS qualification spec and relevant backend and reviewer documentation. It does not change client discovery contracts, confer support on untested routes, publish a release, or authorize copying credentials. Planning review and a plan-only commit are separately authorized; execution requires the exact approved plan and a bounded local grant. Push, PR and live inference are excluded from the current run.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Produce an evidence-bound qualification of clean-host install and discovery and native offline verification for the pinned release, reporting blocked and untested routes honestly.",
  "scope": ["docs/configurable-backends.md", "docs/claude-reviewer.md", "openspec/specs/macos-qualification"],
  "invariants": ["Use the exact pinned release on native Apple Silicon macOS; preserve real home, workspaces and profiles.", "Never copy authentication profiles or secrets, run ad-hoc shell rm -r or rm -rf, push, or create a PR; pinned tools may clean up their own isolated staging and fixture subdirectories.", "Use isolated disposable homes and retain exact commands, exit codes and evidence; quarantine scratch directories.", "Live inference requires a separate explicit grant and clean-host credentials; report blocked or not run without them."],
  "nonGoals": ["Publish or claim support for unverified routes", "Provision credentials or launch a live smoke under the offline grant"],
  "adaptableAssumptions": [],
  "acceptance": ["Record each install, discovery and offline check as pass, fail, blocked or not run with evidence and prerequisites.", "Verify package integrity, preserve host state and report the live smoke prerequisites without claiming execution."],
  "gates": [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"]],
  "localAuthority": {"commits": true, "stop": "Stop on missing prerequisites, failed containment, material drift, exhausted budget or separate live authority boundary."},
  "budgets": {"minutes": 30, "corrections": 1}
}
```
