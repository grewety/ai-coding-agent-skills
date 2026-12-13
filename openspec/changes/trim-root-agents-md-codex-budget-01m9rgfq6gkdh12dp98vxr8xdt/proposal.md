---
metadata_version: 1
artifact: proposal
change: trim-root-agents-md-codex-budget-01m9rgfq6gkdh12dp98vxr8xdt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/947
---

## Why

Root `AGENTS.md` occupies 34,036 UTF-8 bytes. At the default Codex project instruction limit of 32,768 bytes, Drivers can miss the end of Verification and the Child DOX Index.

## What Changes

Reduce the root file to at most 30,000 bytes by linking to existing detailed contracts. Extend the candidate byte check to warn from 30,720 bytes through 32,768 and reject larger roots. Cover both the real instructions and synthetic boundary cases offline.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-preflight-automation` gains a root instruction size requirement alongside existing package limits.

## Impact

Only the root instructions, local checker and regression tests change. Existing reporting, absent-root fixtures and package limits remain compatible. No new dependencies or package releases are needed.

Step A authorizes this draft, local validation, one plan-only commit and a private handover for Supervisor charter review. The contract below describes a potential later local grant. It confers no execution authority. Retain the brief ceilings of 120 minutes, 12 reviews and 20 cumulative packets. The brief's unlimited budget mode does not override integrated token or round limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Fit the complete root contributor contract within 30000 UTF-8 bytes and guard the Codex default limit in local candidate preflight.",
  "scope": ["AGENTS.md", "scripts/check-candidate-contracts.mjs", "scripts/check-candidate.mjs", "tests/check-candidate.test.mjs", "tests/documentation.test.mjs"],
  "invariants": [
    "Keep all eight HTML markers, active pins, Verification and Child DOX Index verbatim, including commands and links.",
    "Preserve every governance and security constraint, existing assertion, fixture and unrelated cap. Keep tests offline and deterministic.",
    "Change scripts/check-candidate.mjs only if existing byte_caps reporting cannot meet the specified behavior."
  ],
  "nonGoals": ["No skill, version, custody, host configuration or current spec edits. No publication or external execution."],
  "adaptableAssumptions": [],
  "acceptance": [
    "The trimmed root measures at most 30000 UTF-8 bytes and comparison with the parent accounts for every retained rule.",
    "Missing roots and 30719 bytes produce no root diagnostic. At 30720 and 32768 bytes byte_caps warns through headroomAlerts. At 32769 bytes the candidate fails. Multibyte fixtures distinguish bytes from code units.",
    "Repository tests protect the 32768-byte ceiling and both final headings. All gates pass and independent review accepts the exact candidate."
  ],
  "gates": [
    ["node", "--test", "tests/check-candidate.test.mjs", "tests/documentation.test.mjs", "tests/skills.test.mjs", "tests/claude-packaging.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Only after accepted charter review, exact approval and separate bounded local grant. Stop at local finish readiness or earlier on drift, missing evidence or exhausted limits."
  },
  "budgets": {"minutes": 120, "corrections": 4}
}
```
