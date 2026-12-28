---
metadata_version: 1
artifact: proposal
change: supervisor-driver-sandbox-and-cli-ergonomics-01maxk8nw7va7dnxn4c08bwrz8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1144
---

# Supervisor preflight and Driver CLI ergonomics

## Why

A registered OpenSpec store can point to a missing directory, and ambiguous handoff guidance can obstruct sandboxed Drivers and live wave custody. Detect stale bindings before admission and clarify the existing operating boundaries.

## What Changes

- Add conditional read-only store registration and directory checks to Wave-Train preflight.
- Clarify live authority, handover bindings, sandbox, runtime, result streaming, CI timers, shadow audit and Herdr logging.
- Update affected package versions, companion guidance and focused tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`: Wave-Train preflight detects stale configured OpenSpec stores.

## Impact

Phase 1 is planning only and drafts remain uncommitted. Local implementation requires matching approval and a separate bounded grant. Protected publication and archive require separate authority. Existing unbound preflight output and custody checks remain compatible. The main spec is synced only through archive.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Read-only bound store preflight",
      "Live authority and sandbox handoff",
      "Documentation, distribution and verification"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only; implementation requires matching approval and separate bounded grant"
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

Standing brief-seal ceilings: maxMinutes 120, maxReviews 12; token budget schemaVersion 2, mode tokens, maxInvocationTokens 1000000, maxRunTokens 10000000, maxChangeTokens 20000000, maxPackets 20, maxRounds 4; publicZeroCost true. Stricter remaining limits apply.

The env-probe, delivery-runtime, xdg-records and runner-preclaim suites in the first gate are run-only; sibling #1143 owns env-probe edits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Detect stale bound OpenSpec stores during Wave-Train preflight and clarify safe Supervisor and Driver CLI handoffs.",
  "scope": [
    "openspec/changes/supervisor-driver-sandbox-and-cli-ergonomics-01maxk8nw7va7dnxn4c08bwrz8/**",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs",
    "skills/delivery-operations/release-train-supervisor/scripts/wave-train-lifecycle.mjs",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md",
    "skills/delivery-operations/release-train-supervisor/references/herdr.md",
    "skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-supervisor-runner.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "openspec/specs/release-train-supervision/spec.md"
  ],
  "invariants": [
    "Keep preflight read-only and preserve the four existing checks and their compatibility when no store binding exists; fail closed with redacted actionable remedies when a configured store is unavailable, invalid, unregistered or its path is not a directory.",
    "Preserve descriptor-3 live authority, grant and handover binding, claim custody and all startup checks.",
    "Nest tests inside existing top-level tests; do not rename fixtures or add top-level tests.",
    "Keep skills/delivery-operations/AGENTS.md byte delta at or below zero, README.md below 15200 UTF-8 bytes, package file count unchanged and wave-train.mjs below 46000 bytes and 900 lines.",
    "Update current spec only through a separately authorized archive of the delta."
  ],
  "nonGoals": [
    "Phase 1 implementation or commits; external runs, remote publication, archive and protected finish without separate authority."
  ],
  "adaptableAssumptions": [
    "Store listing and filesystem checks can be injected for deterministic testing without external stores."
  ],
  "acceptance": [
    "External or pointer-bound stores, including optional grant IDs, resolve through installed wiki helpers and pass a separate read-only registry and registered-directory check; shadow stores pass a vault directory usability check without a registry ID or listing. Errors fail closed without leaking paths.",
    "Unbound preflight retains its four checks and output compatibility; tests cover valid and stale, missing, malformed, unregistered and inaccessible cases.",
    "Documentation covers descriptor-3 lifecycle and handover bindings, sandbox handoff, Node LTS, AgY result envelope, CI timers, shadow store HEAD and live Herdr logging.",
    "Bump Supervisor to 1.31.17 and delivery-operations bundle to 1.49.26 (following 1.49.25 for #1143); synchronize affected companions and preserve headroom."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-supervisor-runner.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-runtime.test.mjs",
      "tests/xdg-records.test.mjs",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs",
      "tests/check-candidate.test.mjs"
    ],
    [
      "node",
      "scripts/build-distribution.mjs"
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
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "finish-ready; stop earlier for material drift, missing custody or authority, security concern or exhausted budget"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
