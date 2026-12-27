---
metadata_version: 1
artifact: proposal
change: split-oversized-delivery-and-supervision-specs-01maw6k9j86075ch003gdf5t9b
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1104
---

# Restore room for Wave-Train specifications

## Why

The supervision and wiki specifications have only 492 and 965 bytes left under the 45,000-byte limit. Moving intact requirements to their domain owners lets future changes extend either contract without compressing its safety rules.

## What Changes

Pair each removal with one verbatim addition in the same change. Preserve both parent identities and purposes. Give each new capability its own purpose and validate all four projected specs before promotion.

## Capabilities

### New Capabilities

- `delivery-wiki-readiness` owns offline checks of checkout identity, scope, storage, vault safety and OpenSpec relationships before dispatch.
- `release-train-driver-runtime` owns Driver launch, terminal adapters, monitoring, handover and retirement.

### Modified Capabilities

- `delivery-wiki` retains brief lifecycle, claims, wave planning, shipment and operational distribution.
- `release-train-supervision` retains wave decisions, grants, integration and governance.

## Impact

Issue binding for the phase brief is `github_issue: 1104`. The canonical URL above identifies the verified issue. Existing consumers keep their paths. Future changes to moved requirements target the new owners. No runtime, package, limit, test or guide changes are needed.

Phase 1 permits only this uncommitted plan and its private checkpoint. Phase 2 allows Driver local commits after Supervisor charter review, matching approval and a separate bounded grant. Push, PR creation, integration and archive each require separate authority.

PR #1 stops at `review-ready` after the unpromoted candidate passes projections, gates and independent review. PR #1 makes no `finish-ready` claim. The `main_spec_edits` check in `scripts/check-candidate.mjs` rejects changing a current spec alongside its active delta. The promotion check in `finish-readiness.mjs` requires committed current specs reflecting the deltas. Only Archive PR #2 promotes the four targets listed in scope.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Preserve all requirement and scenario bytes",
      "Verify projected specs and references for PR #1, then actual specs under separate Archive PR #2 authority",
      "Keep planning isolated"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only"
    ],
    "tasks": [
      "1.1"
    ],
    "gates": [
      "Affected suites",
      "Build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate"
    ]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Restore headroom for wiki and supervision changes by relocating intact requirements into two dedicated capabilities.",
  "scope": [
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/delivery-wiki-readiness/spec.md",
    "openspec/specs/release-train-supervision/spec.md",
    "openspec/specs/release-train-driver-runtime/spec.md"
  ],
  "invariants": [
    "Preserve every requirement and scenario exactly once with unchanged text and ordering within each owner.",
    "Keep Operator wave decision and its following grant in release-train-supervision. Preserve the delivery-wiki Purpose anchor.",
    "Keep existing archives immutable and current specs untouched through PR #1. Retain Live nonblocking Herdr notification in release-train-supervision."
  ],
  "nonGoals": [
    "Changing behavior, public interfaces, skills, tests, docs, README, changelog, distribution, shard configuration or limits.",
    "Publication, integration, archive or issue closure under local authority."
  ],
  "adaptableAssumptions": [
    "The installed CLI may require explicit identity headers for new specs at authorized promotion."
  ],
  "acceptance": [
    "PR #1 local checks require four projections below 38,250 UTF-8 bytes each including identities, with exact parity for all 109 blocks and 289 scenarios. Pass every declared gate including strict all-spec validation, issue metadata and check-candidate.mjs. Obtain independent review of the unpromoted candidate.",
    "Archive PR #2 checks require correct current-spec identities, purposes and requirements on the archived tree, actual sizes below 38,250 bytes each and zero byte_caps warnings for these four specs. Verify all 109 blocks and 289 scenarios against the pinned preimages and rerun every declared gate.",
    "For both PRs the Driver or CI must set OPENSPEC_WAVE_TEST_CLI in the environment to the resolved absolute path of the pinned OpenSpec 2.4.2 JavaScript entrypoint. The native wave archive fixture must pass. A skip fails acceptance. Record its result and the supervisor suite non-skipped pass count for each revision."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs"
    ],
    [
      "node",
      "--test",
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
    "commits": true,
    "stop": "review-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```

The integrated ceilings are 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, four rounds, twenty packets and 120 minutes. Apply any tighter remaining allowance.
