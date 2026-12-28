---
metadata_version: 1
artifact: proposal
change: ci-speedup-pr-resolution-and-retro-capture-01mawsv14ph4212fvp9jdn9zz1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1118
---

# Shorten Windows CI and clarify Supervisor follow-through

## Why

Wave 31 exposed a 19-minute Windows job while its peers finished in under six minutes. The retrospective needs enough timing detail to prevent recurrence, and Drivers need clear guidance on which review threads they can settle under an active grant.

## What Changes

- Extend Q1 in `references/self-improvement-loop.md` with a hosted CI timing checklist and criteria for a speedup brief.
- Document evidence, replies, resolution and escalation in `references/wave-train.md`. Add a short pointer in the skill if useful.
- Profile and split the Wave-Train runner tests, correct scheduling estimates and test the resulting guidance and balance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This clarifies existing retrospective and protected finish duties and refactors test scheduling. Existing grants, interfaces and spec requirements stay intact.

## Impact

scope_specs: none

Phase 1 writes only uncommitted drafts under `openspec/changes/ci-speedup-pr-resolution-and-retro-capture-01mawsv14ph4212fvp9jdn9zz1/` and the private checkpoint. With `skip_specs: true` there is no native delta for Goal-First identity. Use Task-Guided execution after Supervisor charter-v1 acceptance, exact plan approval and a separate bounded `approve and run` grant. The contract below describes prospective work only. Its first seven paths cover implementation and tests. The rest are mechanical companions only. Respect #1117 ownership.

Stop on material drift, uncertain custody, revoked authority or exhausted limits. Apply remaining ceilings of 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 12 reviews, 4 rounds, 20 packets and 120 minutes. External runs, retries, publication and protected finish require applicable separate authority.

## Review charter

```json
{
  "charter": {
    "clauses": ["Hosted CI evidence in Q1", "Bounded PR replies and resolution", "Windows balance with full coverage", "Distribution consistency"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Planning only until reviewed and separately authorized. Preserve sibling scope and all CI and security controls."
    ],
    "tasks": ["1.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate requires fixture_duration_parity, shard_inventory and matrix_parity to pass without skips"]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make recurring hosted CI delays actionable, settle verified PR feedback within existing grants and reduce the longest Windows job without losing test evidence.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/test-shards.mjs",
    "tests/fixture-durations.json",
    "tests/fixture-shards.json",
    "scripts/shard-weights.json",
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
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Preserve all scenarios, assertions, isolation, security controls, failure signals and aggregate V8 line, branch and function coverage.",
    "Keep offlineOpenSpec, portfolioFixture and testCoreRotation exports compatible. Run the core delivery-operations and portfolio suites owned by #1117 and tests/test-shard.test.mjs without editing them.",
    "Honor tighter grants and stops. Escalate unresolved blockers, drift and ambiguous security or CI judgments. Never manufacture clean status or timing evidence.",
    "Keep SKILL.md below 20,400 bytes and at most 500 lines. Package warning at 46 files, maximum 50. Script warning at 46,000 bytes, maximum 50,000 bytes and 900 lines. No new alerts."
  ],
  "nonGoals": [
    "No spec, CLI behavior, workflow topology, production runner or installation changes. No record-io.mjs edits.",
    "Exclude openspec/specs/**, skills/delivery-operations/wiki-delivery-sync/**, packages/delivery-wiki-cli/**, tests/delivery-operations-briefs.test.mjs, tests/delivery-operations.test.mjs, tests/delivery-operations-env-probe.test.mjs, tests/delivery-operations-portfolio.test.mjs, tests/wiki-bootstrap-installers.test.mjs."
  ],
  "adaptableAssumptions": [
    "Choose fixture grouping and setup reductions from profiling. Distribute deterministicRunner across the four Supervisor workers within the existing file assignments."
  ],
  "acceptance": [
    "Q1 covers hosted job, shard and step timing and produces a scoped speedup brief for recurring delays.",
    "Guidance and regression checks distinguish four verified reply and resolution cases from numbered Decision Card stops and require live readback.",
    "All 22 runner scenarios remain covered. Demonstrate balanced six-job projections, exact inventory, duration and matrix parity. Credit speedup only against comparable Windows measurements.",
    "Because legacySuites exempts the Supervisor from duration and worker-sum checks, tests/delivery-operations-supervisor.test.mjs must verify each expected split runner title registers exactly once with an explicit positive duration in tests/fixture-durations.json. All four Supervisor values in tests/fixture-shards.json must match greedy placement of the full registered suite in worker order.",
    "Append a PR #1115 calibration record in scripts/shard-weights.json following blacksmithWindowsReplay52139924260. Preserve run IDs, spans, derived weights and assignment fingerprints for win32/6, win32/8, darwin/2 and darwin/4.",
    "Require fixture_duration_parity to report passed in npm run check:candidate -- --base origin/main --json. A missing or skipped check fails acceptance.",
    "Supervisor 1.31.13 and delivery-operations 1.49.19 agree across source, packaging, guides and release checks."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/test-shard.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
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
    "commits": false,
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
