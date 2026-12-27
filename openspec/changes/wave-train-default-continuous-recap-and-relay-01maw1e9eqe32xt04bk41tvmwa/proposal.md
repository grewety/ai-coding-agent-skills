---
metadata_version: 1
artifact: proposal
change: wave-train-default-continuous-recap-and-relay-01maw1e9eqe32xt04bk41tvmwa
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1103
---

# Close each wave and continue within the grant

## Why

The short request already describes a bounded train. Operators can still mistake a completed wave for the end of the run or miss an authorized feedback handoff because the exit checks are spread across references.

## What Changes

- Make Step 6 and the Wave-Train guide carry one ordered closeout checklist through recap, relay disposition and the next claim or explicit halt.
- Report effective automation and specific holds at startup and clean halt. Check CLI validation and output against the Supervisor instructions.
- Align the self-improvement loop, operations guide, distribution pins and regression coverage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Existing bounded supervision, retrospective and private opt-in requirements cover this correction. Use `skip_specs: true` to isolate the concurrent #1104 spec refactor.

## Impact

scope_specs: none

Phase 1 is confined to `openspec/changes/wave-train-default-continuous-recap-and-relay-01maw1e9eqe32xt04bk41tvmwa/`. The Supervisor package is the exclusive implementation scope. Reserve `tests/delivery-operations-wave-train.mjs` for #1103 CLI fixtures, separate from #1104 and #1105. Limit remaining entries to mechanical companions, including `tests/delivery-operations-supervisor.test.mjs` only for CLI behavior or coverage. Preserve manual resume and existing narrower grants.

Because `skip_specs: true` leaves zero native spec deltas, execution is **Task-Guided** through `tasks.md` under a separate bounded Supervisor execution grant. The Goal-First delta checks in `delivery-control.mjs` (`goalContractIdentity` and `goalContentPaths`) do not apply.

Phase 1 ends with uncommitted drafts for Supervisor charter-v1 review. The Goal Contract describes prospective local work only. Require accepted review, exact freeze and separate bounded `approve and run` before execution. Stop on material drift, lost custody or ambiguous authority. Protected finish remains separate.

Ceilings are 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes. Apply tighter remaining bounds.

## Review charter

```json
{
  "charter": {
    "clauses": ["Bounded continuation", "Retained recap on every exit", "Private deduplicated relay", "Consistent capability reporting"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only. Preserve sibling spec and shard ownership."
    ],
    "tasks": ["1.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Goal Contract

This block is descriptive only for Task-Guided execution. It records the intended outcome, verification and prospective limits. It grants no commit or execution authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "A single authorized Wave-Train request advances through eligible waves, retains every recap and automatically relays eligible framework findings within verified grants.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    "tests/delivery-operations-wave-train.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs"
  ],
  "invariants": [
    "Respect pause, revocation, expiry, wave and spend limits, Decision Cards, separate phase grants, independent review, CI and security gates on every wave.",
    "Require retained closeout evidence and an exclusive claim before each successor. Never infer or extend authority.",
    "Separate local custody, external Later intake and live notification. Sanitize, deduplicate and strictly validate before any notification."
  ],
  "nonGoals": [
    "No edits under openspec/specs, wiki runtime changes, external commits, pushes, unrelated terminals or upstream promotion.",
    "Exclude scripts/test-shard.mjs, scripts/shard-weights.json, tests/test-shards.mjs, tests/test-shard.test.mjs and tests/fixture-shards.json."
  ],
  "adaptableAssumptions": [
    "Reuse existing reference sections and test fixtures where practical. Preserve command syntax and read-only preflight."
  ],
  "acceptance": [
    "Two eligible waves run under one request. Empty queue and every stop condition prevent further dispatch and explain the halt.",
    "Every closed wave including the final one retains seven answers, Friction Miner evidence and integrated drift status. Missing required proof blocks continuation.",
    "Startup and halt show continuous, auto_recap and upstream_feedback_relay with precise holds. Only new sanitized generic findings reach Later and only a validated nonempty batch can trigger one verified pointer.",
    "Step 6, references, CLI, guides and tests agree. Supervisor 1.31.10 keeps SKILL.md below the 20,400-byte warning threshold and within 500 lines. Keep wave-train.mjs within 900 lines. Bundle 1.49.16 ships consistent pins."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/documentation.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs"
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
      "node",
      "scripts/validate-openspec-metadata.mjs",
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
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
