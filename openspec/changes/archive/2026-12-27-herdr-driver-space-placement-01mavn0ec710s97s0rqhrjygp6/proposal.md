---
metadata_version: 1
artifact: proposal
change: herdr-driver-space-placement-01mavn0ec710s97s0rqhrjygp6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1088
---

## Why

Quiet background launches can leave supervised Drivers in Other terminals. The Supervisor needs a verified destination before starting work and evidence that Core used it.

## What Changes

Share caller resolution across both platforms, require placement for supervised Drivers and document the labeled command beside the quiet flags. Ship the helper in Supervisor 1.31.6 and delivery-operations 1.49.11.

## Capabilities

### Modified Capabilities

- `herdr-supervision` requires verified Driver placement and readback.
- `release-train-supervision` binds quiet launches to the selected space.

## Impact

Without a caller or verified caller space, direct interactive Drivers require an explicit override before launch. Existing Core attachment, input and ownership checks remain in force.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Place every supervised interactive Herdr Core Driver in the verified caller space or explicit override on POSIX and Windows and verify placement on readback.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    ".claude-plugin/marketplace.json",
    "README.md",
    "CHANGELOG.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Preserve --no-parent --no-notify and Codex -c tui.notifications=false.",
    "Resolve placement from verified live caller labels or a valid explicit override. Never hardcode terminal addresses or spaces.",
    "Keep the delivery operations AGENTS.md unchanged and projected specs below 45000 bytes.",
    "Preserve all verification gates and use no shell heredocs or recursive force removal commands."
  ],
  "nonGoals": [
    "No push, PR, merge, archive, external run or live terminal changes.",
    "Leave rotation, standalone Herdr and isolated test placement unchanged."
  ],
  "adaptableAssumptions": [
    "The Windows resolver can move into the shared launcher while retaining its profile and custody guards."
  ],
  "acceptance": [
    "Synthetic Core calls prove exact argv order, workspace matching, override handling and failure before dispatch or on mismatched readback.",
    "Both launch guides and published package inventories include the helper and synchronized patch versions."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/herdr-selection.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
    ],
    [
      "npm",
      "test"
    ],
    [
      "npm",
      "run",
      "build"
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
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop on scope drift, missing authority or failed gates. Return the clean local candidate to the Supervisor for review."
  },
  "budgets": {
    "minutes": 90,
    "corrections": 4
  }
}
```
