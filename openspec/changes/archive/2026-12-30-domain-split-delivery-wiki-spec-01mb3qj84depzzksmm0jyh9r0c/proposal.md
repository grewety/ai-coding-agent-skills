---
metadata_version: 1
artifact: proposal
change: domain-split-delivery-wiki-spec-01mb3qj84depzzksmm0jyh9r0c
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1253
---
# Proposal

## Why

At 40,505 bytes, the delivery wiki specification exceeds the 38,250-byte warning threshold. Unrelated work on Supervisor context, past waves and future waves also competes for the same file.

## What Changes

Move ten whole requirements through paired native removals and additions. Keep the remaining 28 in place. The design maps every name to its sole destination and compares scenario counts and text hashes.

## Capabilities

### New Capabilities

- `delivery-wiki-context` owns read-only Supervisor projections, boot selection and completeness.
- `delivery-wiki-recap` owns retrospective inputs, friction evidence and wave drift audits.
- `delivery-wiki-planning` owns safe wave selection, handover and backlog decisions.

### Modified Capabilities

- `delivery-wiki` retains vault structure, brief lifecycle, custody, reconciliation, observations, settings and managed runtime contracts.

## Impact

Commands, output, security checks and installation remain compatible. Readers of moved requirements must use the destination capability after archive. Wiki maintainers handle downstream `scope_specs` changes separately. Keep `project-brief-review-gate` independent.

## Scope and authority

Phase 1 covers only `openspec/changes/domain-split-delivery-wiki-spec-01mb3qj84depzzksmm0jyh9r0c/**` and the private handover. The contract lists product paths separately. Leave canonical files and tests untouched in this phase. No approval, implementation, commit, archive or publication authority follows from this draft. The standing ceilings are 180 minutes, token mode capped at 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change, 12 reviews, four rounds and 20 packets.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Split delivery-wiki into four independently editable specs with exact requirement and scenario parity.",
  "scope": [
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-context/spec.md",
    "openspec/specs/delivery-wiki-recap/spec.md",
    "openspec/specs/delivery-wiki-planning/spec.md",
    "tests/openspec-metadata.test.mjs"
  ],
  "invariants": [
    "Every source requirement has one owner and retains its full text, scenarios, security and authority constraints.",
    "Each projected and archived spec is below 38,250 UTF-8 bytes."
  ],
  "nonGoals": [
    "No runtime, skill, package, limit, candidate script, independent review gate or external wiki changes."
  ],
  "adaptableAssumptions": [
    "Adjust only the scoped metadata test if it requires a capability mapping correction. Preserve coverage."
  ],
  "acceptance": [
    "Match all 38 source names, 121 scenarios and individual normalized SHA-256 values across four projections.",
    "Check documentation, test and drift references. Require clean archive projections and repeat parity and headroom checks after authorized archive."
  ],
  "gates": [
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
      "node",
      "--test",
      "tests/documentation.test.mjs",
      "tests/openspec-metadata.test.mjs"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "npm",
      "test"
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
    "commits": false,
    "stop": "Stop after validated uncommitted drafts and private handover. Require separate authority for execution, commits and finish. Stop on scope drift, parity failure or budget exhaustion."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
