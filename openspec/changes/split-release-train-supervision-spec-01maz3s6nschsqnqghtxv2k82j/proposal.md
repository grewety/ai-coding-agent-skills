---
metadata_version: 1
artifact: proposal
change: split-release-train-supervision-spec-01maz3s6nschsqnqghtxv2k82j
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1176
---

# Split release train supervision specification

## Why

The 43,278-byte supervision spec exceeds the 38,250-byte warning threshold. Six cohesive fleet-status requirements can live in their own capability while preserving the supervision contract and restoring headroom.

## What Changes

- Move Untrusted fleet discovery, Advisory fleet snapshot, Private records binding, Derived train observation, Grant-aligned rotation and Existing vault runtime compatibility verbatim to delivery-wiki-fleet-status via native deltas.
- Preserve Operator wave decision and all other core supervision requirements. No behavior changes.

## Capabilities

### New Capabilities

- `delivery-wiki-fleet-status`: existing fleet observations and rotation compatibility.

### Modified Capabilities

- `release-train-supervision`: remove only the six migrated requirements.

## Impact and scope_paths

- `openspec/changes/split-release-train-supervision-spec-01maz3s6nschsqnqghtxv2k82j/**`
- `openspec/specs/release-train-supervision/spec.md`
- `openspec/specs/delivery-wiki-fleet-status/spec.md`

The latter two paths are archive destinations only. Goal-First fits one cohesive local outcome with fixed invariants and verification, while allowing archive formatting details to adapt. Phase 1 ends with uncommitted drafts; accepted charter review, exact approval and a separate bounded grant precede later work. Protected finish and archive require separate authority.

Standing ceilings: `maxMinutes: 120`, `maxReviews: 12`, `maxInvocationTokens: 1000000`, `maxRunTokens: 10000000`, `maxChangeTokens: 20000000`, `maxPackets: 20`, `maxRounds: 4`; tighter remaining bounds apply.

Before archive, recheck the `release-train-supervision/spec.md` source preimage and confirm `openspec/specs/delivery-wiki-fleet-status/` is absent; stop on drift or collision.

## Verification

- `openspec validate --all --strict`
- `node scripts/validate-openspec-metadata.mjs --require-issue`
- `node scripts/check-candidate.mjs --base origin/main --json`
- `npm run build`
- On both PR 1 (implementation) and PR 2 (archive), set `OPENSPEC_WAVE_TEST_CLI` to the resolved OpenSpec 2.4.2 JavaScript entrypoint path when running `node --test tests/delivery-operations-supervisor-runner-preclaim.test.mjs`; count any skip as failure.
- `node --test tests/documentation.test.mjs`
- PR 1: require `archive_projection` to show both specs below 38,250 bytes. The pre-archive `byte_caps` headroom alert on `openspec/specs/release-train-supervision/spec.md` is expected until archive.
- PR 2: require actual post-archive sizes of `openspec/specs/release-train-supervision/spec.md` and `openspec/specs/delivery-wiki-fleet-status/spec.md`, including identity frontmatter, below 38,250 bytes, with zero `byte_caps` alerts on either path.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Preserve six fleet-status requirements and scenarios verbatim in the new capability.",
      "Retain all other supervision requirements and verify spec headroom."
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only; current specs and all files outside this change remain untouched."
    ],
    "tasks": [
      "1.1"
    ],
    "gates": [
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate",
      "npm run build",
      "Focused tests: on both PR 1 and PR 2, set OPENSPEC_WAVE_TEST_CLI to the resolved OpenSpec 2.4.2 JavaScript entrypoint path for the preclaim test and count any skip as failure"
    ]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Move six fleet-status requirements into a cohesive capability without changing their meaning or core supervision requirements.",
  "scope": [
    "openspec/changes/split-release-train-supervision-spec-01maz3s6nschsqnqghtxv2k82j/**",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/delivery-wiki-fleet-status/spec.md"
  ],
  "invariants": [
    "Preserve every moved requirement and scenario verbatim, including all normative words.",
    "Keep Operator wave decision and all other core supervision requirements unchanged.",
    "Current specifications change only through authorized archive; retain the new capability Purpose and current-spec identity metadata.",
    "Both resulting specs remain below 38250 bytes warning and 45000 bytes hard limit."
  ],
  "nonGoals": [
    "Runtime, test, documentation and behavior changes; publication and archive without separate authority."
  ],
  "adaptableAssumptions": [
    "Archive formatting and metadata may add bytes; verify actual promoted files."
  ],
  "acceptance": [
    "Exactly the six named requirements move with zero semantic loss and no duplicate or missing scenarios.",
    "The remaining supervision spec retains Operator wave decision and all other requirements.",
    "Strict validation, issue metadata, build, candidate headroom and focused tests pass.",
    "On PR 1 archive_projection shows both specs below 38250 bytes; the pre-archive byte_caps headroom alert on openspec/specs/release-train-supervision/spec.md is expected until archive.",
    "On PR 2 actual post-archive sizes of both specs, including identity frontmatter, are below 38250 bytes and neither path has byte_caps alerts.",
    "On both PR 1 and PR 2, run the preclaim test with OPENSPEC_WAVE_TEST_CLI set to the resolved OpenSpec 2.4.2 JavaScript entrypoint path; any skip fails."
  ],
  "gates": [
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
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "env",
      "OPENSPEC_WAVE_TEST_CLI=<resolved OpenSpec 2.4.2 JavaScript entrypoint path>",
      "node",
      "--test",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "review-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
