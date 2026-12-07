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

- Route portable packages to one shared destination for selected clients with verified support. Use Antigravity's dedicated route when its installed version is below 1.5.20 or cannot be verified. Detect Codex only from `~/.codex`. Keep the four existing native selectors and their default or explicit selection rules.
- When Claude Code has a planned portable package in `~/.claude/skills`, credit Grok to that copy if selected. Grok keeps `~/.grok/skills` for packages it needs independently.
- Deduplicate package operations by canonical destination while reporting every selected client served by each destination.
- Support an explicit per-package native-client exception for a dedicated destination. All nine current packages remain portable.
- Show stale and secondary discovery conflicts in a write-free preview. Require `--update` before proceeding when a selected client has a stale off-route copy. Continue to back up replaced packages and leave off-route copies available for separate operator review.
- Document advisory secondary discovery conflicts such as those for an observed OpenCode configuration. Keep client attribution separate from runtime discovery, including for a Claude Code-only exception that Grok can discover indirectly.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `local-skill-installation` covers capability-based destinations, deduplication, explicit package exceptions, and cross-path conflict handling.

## Impact

Implementation scope is `scripts/install-local-skills.mjs`, `scripts/AGENTS.md`, `docs/openspec-installation.md`, `tests/local-profile-installation.test.mjs`, and `tests/native-installation.test.mjs`. README scope is `### Copy every local package to global agent profiles` and the `### Codex`, `### Kilo`, and `### Pi` subsections of `## Advanced: native directory installation`, as applicable to the native recipe tests. Also in scope are the local-installation section of `docs/claude-installation.md`, the local-installation block of `tests/documentation.test.mjs`, and a local-installation note under `CHANGELOG.md` Unreleased if needed.

Antigravity's portable destination is conditional on the installed version, and Codex detection requires its own configuration. Grok consumes a planned Claude Code copy for eligible portable packages in combined runs. Claude Code and Hermes retain their existing routing, and home and selector isolation continue to apply. OpenCode and Pi inform discovery guidance and warnings. Kilo retains its documented client-specific routes until verified. Package bytes, the public index, Hermes registration and scanning, and the parallel #260 package, delivery-operations, and version-pin work are outside scope.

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
    "Use the verified client capability table, preserve existing selectors and home isolation, and detect Codex only from its own configuration. Keep all nine catalog packages portable.",
    "Deduplicate canonical package destinations and retain complete staging, path safety, activation checks, and partial-failure reporting.",
    "A clean plan creates at most one discoverable copy per targeted agent for each eligible package under the verified discovery routes.",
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
    "A clean four-client plan with Antigravity verified at 1.5.20 or later writes each portable package once to the shared directory for Codex and Antigravity and once to the Claude directory for Claude Code and Grok. It schedules no portable copy for the Grok directory and treats a pre-existing copy there as update-gated.",
    "Antigravity falls back to its dedicated directory when its installed version is older or cannot be verified, and reports the baseline check in preview and live output. Creating the shared directory for Antigravity alone does not detect Codex.",
    "Valid dedicated exceptions target only the declared selected native client. A Claude Code declaration credits Claude Code alone, and a Grok declaration routes only to the Grok directory. Invalid declarations fail before writes.",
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
