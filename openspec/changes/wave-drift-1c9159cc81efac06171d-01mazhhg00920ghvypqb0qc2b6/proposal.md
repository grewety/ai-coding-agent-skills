---
metadata_version: 1
artifact: proposal
change: wave-drift-1c9159cc81efac06171d-01mazhhg00920ghvypqb0qc2b6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1254
---

# Proposal

## Why

Wave 53 found three places where the current requirements give operators incomplete guidance. They omit an optional bundle, understate which scripts the candidate gate checks and direct reviewers to the wrong quarantine directory for managed clones.

## What Changes

Replace one requirement per capability with a complete account of shipped behavior. Phase 1 writes only the native planning inputs under `openspec/changes/wave-drift-1c9159cc81efac06171d-01mazhhg00920ghvypqb0qc2b6/`. The Goal Contract lists the three eventual spec destinations separately.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` enumerates all four isolated bundles and nine skills.
- `delivery-preflight-automation` distinguishes blocking findings, warnings and guarded reads by script location and added lines.
- `contained-independent-review` distinguishes managed cache retirement from sibling quarantine.

## Impact

Existing installations, prerequisites, APIs, versions and workspace layouts remain compatible. No runtime, test, distribution, guide or unrelated spec edits are needed. The Operator authorized draft validation and private handover only. Later gates and the next drift audit remain pending.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reconcile the three Wave 53 discrepancies with shipped packaging, candidate inspection and reviewer retirement behavior.",
  "scope": [
    "openspec/specs/openspec-integration/spec.md",
    "openspec/specs/delivery-preflight-automation/spec.md",
    "openspec/specs/contained-independent-review/spec.md"
  ],
  "invariants": [
    "Keep each projected spec below 38,250 UTF-8 bytes.",
    "Preserve explicit adoption, bundle isolation and all nine package scan obligations.",
    "Preserve sink blocking and the narrow guarded read exception.",
    "Require private ownership, verified identity, unchanged attachments and same-filesystem intact rename."
  ],
  "nonGoals": [
    "No changes to code, scripts, skills, tests, manifests, versions, guides or other capabilities.",
    "No current spec sync, archive, publication or external runs during planning."
  ],
  "adaptableAssumptions": [
    "Scenario wording and grouping may vary while preserving all existing guarantees and both workspace layouts."
  ],
  "acceptance": [
    "Match the marketplace and distribution inventory exactly with each skill in one bundle.",
    "Distinguish root and packaged inspection outcomes, including multiline changes, warnings and unsafe flags.",
    "Specify both unique quarantine destinations and refuse unowned changes without replacement.",
    "Pass the listed gates."
  ],
  "gates": [
    ["openspec", "validate", "--all", "--strict"],
    ["node", "scripts/validate-openspec-metadata.mjs", "--require-issue"],
    ["node", "--test", "tests/documentation.test.mjs"],
    ["node", "--test", "tests/claude-packaging.test.mjs", "tests/check-candidate.test.mjs", "tests/review-candidate.test.mjs", "tests/xdg-records.test.mjs"],
    ["npm", "run", "build"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "After exact approval and a separate bounded local grant, stop at local finish readiness, or earlier on drift, missing evidence or exhausted limits."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
