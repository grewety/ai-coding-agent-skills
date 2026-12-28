---
metadata_version: 1
artifact: proposal
change: rescue-retrospective-across-mid-wave-rotations-01mawt3jh98q80vs8aexwaq9km
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1117
---

# Preserve retrospective evidence across mid-wave rotations

## Why

When a Supervisor rotates at 65% context utilization or after compaction, the successor can lose observations held only in the retiring session. Recording them as they occur lets the final Supervisor account for the whole wave.

## What Changes

- Add `wiki.mjs retro-note` and an exported append helper for private Q1–Q7 observations.
- Flush final observations before rotation, include a compact digest in the structured handover and point the successor to the ledger.
- Merge validated observations into `wave-recap` as supporting context while keeping the Supervisor responsible for all seven answers.

## Capabilities

### New Capabilities

None in the OpenSpec inventory.

### Modified Capabilities

None. This tooling change supports the existing retrospective workflow. Use `scope_specs: none` and `skip_specs: true`.

## Impact

Phase 1 owns only `openspec/changes/rescue-retrospective-across-mid-wave-rotations-01mawt3jh98q80vs8aexwaq9km/`. Leave drafts uncommitted for Supervisor charter-v1 review. The contract describes prospective Task-Guided work under the prescribed method. Require accepted review and separate authority for plan commit, frozen approval and bounded execution via `approve and run`. No current commit or implementation grant follows from this proposal.

The first three scope entries are exclusive implementation paths. All remaining entries are mechanical companions only. In `tests/delivery-operations-wave-train.mjs:539` only, update the `recorded?.skill_version` assertion from `"1.39.14"` to `"1.39.15"`. Reserve `deterministicRunner` and every other line for #1118. Run `tests/delivery-operations-supervisor.test.mjs` without editing it.

Apply the tighter remaining limits across restarts and retries. Cap tokens at 1,000,000 per invocation, 10,000,000 per run and 20,000,000 per change. Allow at most 12 reviews, 4 rounds, 20 packets and 120 minutes. Hold on unverifiable usage, custody or scope drift.

## Review charter

```json
{
  "charter": {
    "clauses": ["Private incremental evidence", "Bounded rotation continuity", "Lossless recap context", "Portable distribution"],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Uncommitted planning only until Supervisor review and separate authorization."
    ],
    "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "A Supervisor can finish the seven-question recap from private wave evidence after any number of mid-wave rotations, preserving each distinct observation and all explicit answers.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "packages/delivery-wiki-cli/package.json",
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
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Keep the ledger private, wave-bound and append-only. Reject unsafe or malformed evidence before publication or retirement. Keep raw records, secrets and machine paths out of tracked output.",
    "Preserve prompt and handover limits, startup checks, explicit answers, read-only preview and the seven-question completion gate.",
    "Add no wiki package files. Keep at most 50, retain shared record-io.mjs unchanged and introduce no headroom alerts."
  ],
  "nonGoals": [
    "No spec edits, Supervisor package changes, Supervisor suite edits, Wave-Train edits beyond the single line 539 skill_version pin, shard or fixture calibration, installation, external run or publication."
  ],
  "adaptableAssumptions": [
    "The existing helper module and internal bounds may vary within the design constraints. Mechanical companions are restricted to synchronized pins, guidance and checks."
  ],
  "acceptance": [
    "Two sessions append through retro-note and repeatable rotation flags. Handover carries a bounded digest and the prompt references the same ledger even after compaction.",
    "Only explicit --mid-wave permits active linked Driver worktrees and an empty next lane with active now work. Enforce UTF-8 limits of 4096 bytes for the digest, 16384 for handover and 8192 for the prompt.",
    "Recap counts unique observations across sessions, groups them by question, preserves explicit answers and retains legacy behavior without notes.",
    "Tests reject malformed, unsafe and wrong-wave records without partial publication. Distribution pins, guidance and size checks agree."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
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
    "commits": true,
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```
