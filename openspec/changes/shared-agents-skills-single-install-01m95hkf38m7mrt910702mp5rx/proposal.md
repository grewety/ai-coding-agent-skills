---
metadata_version: 1
artifact: proposal
change: shared-agents-skills-single-install-01m95hkf38m7mrt910702mp5rx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/259
---
# Install portable skills once in the shared user directory

## Why

Codex already installs into `~/.agents/skills`, while Antigravity can discover that same directory and still receives a dedicated copy. Routing both clients to the shared directory without deduplicating the installer plan would schedule the same package twice and fail after the first activation.

## What Changes

- Route portable packages to one shared destination for selected clients with verified support and to their existing dedicated destinations where shared support is absent or unverified. Keep the four existing native selectors and their default or explicit selection rules.
- Deduplicate package operations by canonical destination while reporting every selected client served by each destination.
- Support an explicit per-package native-client exception for a dedicated destination. All nine current packages remain portable.
- Show stale and secondary discovery conflicts in a write-free preview. Require `--update` before proceeding when a selected client has a stale off-route copy. Continue to back up replaced packages and leave off-route copies available for separate operator review.
- Document when required dedicated copies produce secondary discovery warnings even on a clean install. Keep shared installation, client discovery, and runtime precedence distinct.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-skill-installation` covers capability-based destinations, deduplication, explicit package exceptions, and cross-path conflict handling.

## Impact

Implementation scope is `scripts/install-local-skills.mjs`, `scripts/AGENTS.md`, `docs/openspec-installation.md`, `tests/local-profile-installation.test.mjs`, and `tests/native-installation.test.mjs`. Also in scope are the local-installation sections of `README.md` and `docs/claude-installation.md`, the local-installation block of `tests/documentation.test.mjs`, and a local-installation note under `CHANGELOG.md` Unreleased if needed.

Antigravity's portable destination changes from its dedicated directory to the shared directory on the supported baseline. Codex, Claude Code, Grok, Hermes profile routing, and existing home and selector isolation remain compatible. OpenCode and Pi inform discovery guidance and warnings. Kilo retains its documented client-specific routes until verified. Package bytes, the public index, Hermes registration and scanning, and the parallel #260 package and release work are outside scope.

Phase 1 ends at a validated local planning commit. The Supervisor owns charter review and the approval boundary. Implementation requires matching approval and a separate bounded local grant. Profile cleanup, protected publication, and integration each require their own authority.

## Goal Contract

The numeric limits below are proposed ceilings for later local execution. The tracked scope is narrowed to the sections and test block listed under Impact. The current capability spec can be promoted only at its authorized promotion boundary.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Install each eligible native skill package once per canonical destination, with truthful previews, explicit package exceptions, and preserved local copies and backups.",
  "scope": [
    "scripts/install-local-skills.mjs",
    "scripts/AGENTS.md",
    "docs/openspec-installation.md",
    "docs/claude-installation.md",
    "README.md",
    "CHANGELOG.md",
    "tests/local-profile-installation.test.mjs",
    "tests/native-installation.test.mjs",
    "tests/documentation.test.mjs",
    "openspec/specs/local-skill-installation/spec.md"
  ],
  "invariants": [
    "Use the verified client capability table and preserve existing selectors and home isolation. Keep all nine catalog packages portable.",
    "Deduplicate canonical package destinations and retain complete staging, path safety, activation checks, and partial-failure reporting.",
    "Dry-run writes nothing. Replacements need explicit update and complete destination backups. Report off-route copies and leave them intact.",
    "Preserve Hermes provenance and explicit historical purge safeguards. Track no machine-local paths."
  ],
  "nonGoals": [
    "Edit the parallel #260 paths, package contents, marketplace, public index behavior, version pins, or starter inventory.",
    "Add selectors for OpenCode, Pi, or Kilo or write client settings or real profiles.",
    "Publish, integrate, archive, or clean up installed duplicates under local execution authority."
  ],
  "adaptableAssumptions": [
    "The internal plan and attribution shape can adapt while preserving physical counts and visible destinations.",
    "Read-only secondary discovery covers known paths beneath the selected native user home."
  ],
  "acceptance": [
    "A clean four-client plan writes one shared destination and the required Claude Code and Grok dedicated destinations, with discovery warnings where roots overlap.",
    "Valid dedicated exceptions route only to the declared selected native client. Invalid declarations fail before writes.",
    "Stale copies appear in preview and block a live run without update. Updated destinations keep full backups and off-route copies remain intact.",
    "The scoped documentation and scratch tests agree with the spec delta. The promoted capability fits 45,000 bytes."
  ],
  "gates": [
    [
      "openspec",
      "validate",
      "shared-agents-skills-single-install-01m95hkf38m7mrt910702mp5rx",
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
      "tests/openspec-metadata.test.mjs",
      "tests/openspec-references.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/local-profile-installation.test.mjs",
      "tests/native-installation.test.mjs",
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
      "node",
      "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "The proposed local authority requires matching approval and a separate bounded grant. Stop at exact-candidate review readiness, or on scope or invariant drift, unresolved safety, missing evidence, or exhausted budget."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 1
  }
}
```
