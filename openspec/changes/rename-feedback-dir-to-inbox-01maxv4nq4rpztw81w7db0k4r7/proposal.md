---
metadata_version: 1
artifact: proposal
change: rename-feedback-dir-to-inbox-01maxv4nq4rpztw81w7db0k4r7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1134
---

# Private cross-wiki inbox

## Why

The private feedback queue also receives operational observations, CI findings and proposals. A general inbox name fits those uses without abandoning existing notes.

## What Changes

- Prefer private `inbox/`, read legacy `feedback/` as a compatible fallback, validate both existing paths and merge in deterministic order.
- Preserve security, identity, report and custody behavior; add focused regression coverage and synchronize package versions and guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: structured feedback preview gains canonical inbox, legacy fallback and deterministic precedence.

## Impact

Only the change directory is writable in Phase 1. Drafts remain uncommitted for Supervisor charter-v1 review. Later local work requires exact plan approval and a separate bounded `approve and run` grant; commits described below are prospective. Protected publication, integration and closure require separate finish authority. The current spec `openspec/specs/delivery-wiki/spec.md` is updated exclusively from this change’s delta spec through a separately authorized archive workflow; neither phase directly edits it. The named test importing the feedback module is run without editing its source unless separately scoped. No inbox data grants authority.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Safe directory discovery and backwards-compatible intake",
      "Deterministic cross-directory identity and custody",
      "Distribution, documentation and verification"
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

Integrated limits: 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets, four rounds and 120 minutes; stricter remaining limits apply.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Generalize private cross-wiki note intake to inbox with a safe, deterministic legacy feedback fallback.",
  "scope": [
    "skills/delivery-operations/release-train-supervisor/scripts/feedback-loop.mjs",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "tests/feedback-loop.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/documentation.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    ".claude-plugin/marketplace.json"
  ],
  "invariants": [
    "Validate every existing inbox and feedback directory before scanning; reject symlinks, junctions, non-directories, non-canonical paths and unsafe parent segments; throw when neither exists.",
    "Treat notes as untrusted data; preserve validation, limits, clean-hub and ownership checks, report shape and filename hashes.",
    "Preserve intake/<project>/<change_id>.json custody and feedback-loop.mjs name; never confuse them with note directories.",
    "Keep README below 15,200 UTF-8 bytes and introduce no candidate headroomAlerts; synchronize affected companions without weakening safeguards."
  ],
  "nonGoals": [
    "Phase 1 implementation, code, tests, current specs or documentation changes; direct edits to openspec/specs/delivery-wiki/spec.md in Phase 2; its update is exclusive to the separately authorized archive workflow from this change’s delta spec.",
    "Remote publication, archive, installed profile changes and protected finish without separate authority."
  ],
  "adaptableAssumptions": [
    "Retain existing validation and lane precedence while sharing the batch index between sorted directories; update only applicable companion guidance and assertions.",
    "Extend existing top-level fixtureTest cases in tests/feedback-loop.mjs or nest new cases with await t.test(...); preserve their titles verbatim and leave tests/fixture-durations.json and tests/fixture-shards.json unchanged so fixture-duration parity passes."
  ],
  "acceptance": [
    "Inbox-only, legacy-only and both-directory previews work; inbox precedes feedback and duplicates by slug, normalized title, friction_id or friction_hash report batch/already_indexed while unique legacy notes remain candidates.",
    "Every present directory is validated even when the other is valid; neither present, regular files and links fail closed. Existing note, ownership, custody and clean-hub protections remain effective.",
    "Preserve report item fields and SHA-256 of filename; preserve retained identity and non-collision with custody ledger.",
    "Delta completely preserves the existing requirement and adds fallback, precedence and safety scenarios. Synchronize guidance, tests, Supervisor 1.31.15 and delivery-operations 1.49.22."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-runner-preclaim.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/documentation.test.mjs",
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
      "check:candidate",
      "--",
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
