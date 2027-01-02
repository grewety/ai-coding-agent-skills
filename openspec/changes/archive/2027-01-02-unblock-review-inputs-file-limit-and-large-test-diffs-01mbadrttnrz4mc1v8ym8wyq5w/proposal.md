---
metadata_version: 1
artifact: proposal
change: unblock-review-inputs-file-limit-and-large-test-diffs-01mbadrttnrz4mc1v8ym8wyq5w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1322
---
# Proposal

## Why

A small edit in either delivery operations test suite blocks standard candidate review because the entire test file exceeds 128 KiB. During #1318 the operator had to prepare a separate review script.

## What Changes

- For oversized modifications to existing top-level `tests/*.mjs` files, seal an explicit context notice alongside the complete packetized diff. Verify and scan the full source before export.
- Keep existing whole-file limits for other inputs and preserve packet budgets, receipt requirements and legacy replay.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` permits bounded context for eligible test modifications and requires complete hunk coverage.

## Impact

Limit runtime changes to review input construction and shared scanning. Exercise the standard CLI in isolated fixtures. Update autonomous-implementation-review from 0.44.3 to 0.44.4 and autonomous-orchestration from 1.34.3 to 1.34.4 with matching catalog, root `AGENTS.md` verifier pin, companion guides (`docs/{claude-reviewer,worker-runtime,environment-preparation,claude-installation,openspec-installation,openspec-workflow}.md`), and assertions. No new dependencies, reviewer privileges or live runs.

The Operator retains approval and publication authority. Phase 1 ends at a verified plan freeze or an earlier policy stop.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Update `review-inputs.mjs` (`autonomous-implementation-review`) so changed files exceeding the `128 KiB` inline full-file limit (especially large multi-suite `tests/*.mjs` files) no longer abort `review-candidate.mjs --prepare`: support deterministic diff/hunk-bounded context extraction (or controlled larger test-file allowance) within total packet byte budgets while preserving fail-closed binary, symlink, secret, and out-of-root containment checks.",
  "scope": [
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-inputs.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/scripts/run-implementer.mjs",
    "tests/review-candidate.test.mjs",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/contained-independent-review/spec.md"
  ],
  "invariants": [
    "Preserve fail-closed symlink/traversal, binary-file, secret-redaction, and packet byte-ceiling guarantees; never silently drop modified diff hunks from reviewer visibility."
  ],
  "nonGoals": [
    "Bypassing `review-candidate.mjs` packet preparation or weakening read-only review verification."
  ],
  "adaptableAssumptions": [
    "The representation of limited context may change if every changed hunk stays visible and replay remains exact."
  ],
  "acceptance": [
    "Prepare, execute with an offline fixture and verify small edits in both large test files through review-candidate.mjs. Retain all hunks in ordinary and annotated packets.",
    "Reject unsafe content anywhere in the source, invalid paths, broken seals and excess budgets before exposure. Preserve existing whole-file behavior for other inputs.",
    "Keep package versions, documentation and tests consistent."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/review-candidate.test.mjs",
      "tests/review-direct-receipts.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
      "test:security"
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
    "stop": "Require exact approval and separate local execution authority before implementation. Stop at local finish-ready or earlier on drift, failed preflight or exhaustion. No publication."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
