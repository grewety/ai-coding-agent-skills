---
metadata_version: 1
artifact: proposal
change: offline-local-skill-doctor-transcript-grader-01maye6m0n2jgck9nqt98j4mer
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1159
---

# Offline local skill doctor

## Why

Local session evidence and installed skill size are difficult to evaluate consistently without risking disclosure or changing the project. Provide a deterministic local diagnostic that suggests improvements with evidence while keeping source material private.

## What Changes

- Add an offline `wiki.mjs skill-doctor` collector, redactor and grader for Claude, Codex and agy, with opt-in scratch reports and observation drafts.
- Wire the command and managed runtime, document its limits, add isolated offline fixtures and synchronize package versions and inventories.

## Capabilities

### New Capabilities

None: this is an additive local diagnostic and documentation, not a promoted capability specification.

### Modified Capabilities

None. `scope_specs: none`; `skip_specs: true`. Prescribed methods, ordered integration and staged authority require Task-Guided execution.

## Impact

The exact permitted paths are listed in `scope_paths` below; the change directory wildcard covers its four planning files. Mechanical companions are restricted to synchronized versions, inventories and directly relevant guidance; preserve other work. `scaffold-paths.mjs` is inspected but needs no planned edit unless material drift is separately resolved. No new top-level `.test.mjs` inventory entry.

Phase 1 ends with uncommitted drafts. Accepted charter-v1 review, frozen plan approval and a separate bounded local grant precede implementation. Protected finish and external runs need separate authority. Stop on material drift, missing custody, ambiguity or exhausted limits.

## Charter boundaries and ceilings

Read-only sandbox cannot execute shell commands or rehash external files. Independent review assesses declared evidence within that boundary. The standing brief-seal ceilings are `maxMinutes: 120`, `maxReviews: 12`, `maxInvocationTokens: 1000000`, `maxRunTokens: 10000000`, `maxChangeTokens: 20000000`, at most 20 packets and 4 rounds. These are ceilings, not authority to execute reviews or spend.

## Verification

`openspec validate --all --strict` uses the approved host OpenSpec 2.4.2 CLI; all other gates invoke `node` directly.

```sh
node --test tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```


## scope_paths

- `openspec/changes/offline-local-skill-doctor-transcript-grader-01maye6m0n2jgck9nqt98j4mer/**`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-skill-doctor.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs`
- `skills/delivery-operations/wiki-delivery-sync/SKILL.md`
- `skills/delivery-operations/wiki-delivery-sync/references/skill-doctor.md`
- `skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md`
- `skills/delivery-operations/AGENTS.md`
- `packages/delivery-wiki-cli/package.json`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/openspec-workflow.md`
- `tests/wiki-skill-doctor.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/wiki-bootstrap-installers.test.mjs`
- `tests/delivery-operations.test.mjs`
- `tests/delivery-operations-env-probe.test.mjs`
- `tests/delivery-operations-portfolio.test.mjs`
- `tests/delivery-operations-wave-train.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`

## Invariants

- Read local sources only; no network, subprocess execution, installed profile mutation, tracked repository writes or raw transcript emission. Explicit report and observation output must be outside the repository and source roots; dry-run makes no writes.
- Redact paths, usernames, credentials and secrets on all output channels, including errors and generated drafts; use sanitized evidence identifiers and no raw transcript excerpts. Do not follow symlinks outside allowed roots.
- Preserve existing commands, runtime ownership and upgrade compatibility, fixture isolation, test inventory and shared helpers. Keep wiki.mjs below 46000 bytes, README at or below 15186 bytes, and package within limits.
- No changes to autonomous-implementation-review or openspec-delivery packages; preserve testPreclaimRecovery.

## Non-goals

- No network, installation, external execution, publication, protected finish, mutation of skills, agent instructions or pitfalls, or changes to archived specs.

## Assumptions

- Parsers recognize documented fixture-supported harness structures and report unsupported or inaccessible data without asserting missing signals as success.

## Acceptance

- Synthetic Claude, Codex and agy JSONL, JSON and text sources produce deterministic evidence-linked signals across efficiency, output quality, compliance and bloat; missing and unreadable sources are reported.
- All output and errors are sanitized, symlink escapes and unsafe output paths rejected, dry-run writes nothing, and source and tracked files remain unchanged.
- Managed runtime inventory and historic upgrades, CLI help, package inventory, versions, documentation and offline tests agree.

The correction budget is 3; the 120-minute ceiling and remaining review and token ceilings are stated above.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Offline and read-only operation",
      "Privacy redaction across all outputs",
      "Zero self-mutation of sources, installed profiles and tracked files",
      "Four-dimension grading with evidence",
      "Runtime and distribution compatibility"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning-only and ends with uncommitted validated drafts; implementation requires accepted charter review, frozen approval and a separate bounded grant."
    ],
    "tasks": [
      "1.1",
      "1.2",
      "2.1",
      "2.2"
    ],
    "gates": [
      "node --test tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs",
      "node scripts/build-distribution.mjs",
      "openspec validate --all --strict",
      "node scripts/validate-openspec-metadata.mjs --require-issue",
      "node scripts/check-candidate.mjs --base origin/main --json"
    ]
  }
}
```
