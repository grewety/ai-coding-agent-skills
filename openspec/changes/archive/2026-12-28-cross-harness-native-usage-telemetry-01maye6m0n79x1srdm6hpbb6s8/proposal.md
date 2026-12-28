---
metadata_version: 1
artifact: proposal
change: cross-harness-native-usage-telemetry-01maye6m0n79x1srdm6hpbb6s8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1177
---

# Cross-harness native usage telemetry

## Why

Wave recap ROI evidence lacks a portable, bounded way to incorporate observed native harness usage. Missing or partial logs must remain distinguishable from measured zero and must not obstruct existing closeout proof.

## What Changes

- Add a read-only, dependency-free JSONL extractor for Claude, Codex, AgY and Pi, including available subagent rollups, provider/model attribution, usage and tool counts, explicit session origin and partial coverage diagnostics.
- Add a sanitized optional private usage sidecar alongside recap evidence, preserving the exact `recap.json` schema and fail-open behavior for absent or unavailable usage.
- Add isolated synthetic tests within an existing fixture and synchronize package inventory, versions and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This bounded additive tooling change uses `scope_specs: none` and `skip_specs: true`; prescribed steps select Task-Guided execution.

## Impact

Prospective exact `scope_paths`:

- `openspec/changes/cross-harness-native-usage-telemetry-01maye6m0n79x1srdm6hpbb6s8/**`
- `skills/delivery-operations/release-train-supervisor/scripts/harness-usage.mjs`
- `skills/delivery-operations/release-train-supervisor/scripts/wave-recap-proof.mjs`
- `skills/delivery-operations/release-train-supervisor/SKILL.md`
- `skills/delivery-operations/release-train-supervisor/references/wave-train.md`
- `skills/delivery-operations/AGENTS.md`
- `.claude-plugin/marketplace.json`
- `README.md`
- `CHANGELOG.md`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/claude-installation.md`
- `docs/openspec-workflow.md`
- `tests/harness-usage.mjs`
- `tests/delivery-operations-supervisor.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`
- `AGENTS.md`

`tests/documentation.test.mjs` is a required version-parity suite read by the candidate check; it reads `marketplace.json` and `SKILL.md` dynamically and needs editing only if its assertions change. Root `AGENTS.md` is conditional on applicable durable contract changes. Do not edit `wave-train-watchdog.mjs` or `wave-train.mjs`, add top-level test files or fixture tests, or change shard and duration inventories without separately resolving scope. Preserve historical changelog entries. Phase 1 permits only uncommitted drafts in this change directory. Implementation requires accepted charter review, exact plan approval and a separate bounded grant; external runs and protected finish require separate authority.

## Review charter

```json
{
  "charter": {
    "clauses": ["Bounded read-only cross-harness extraction", "Truthful attribution and partial coverage", "Sanitized optional recap compatibility", "Offline fixtures and portable package parity"],
    "boundaries": ["No raw prompts, secrets or machine-local paths in usage evidence", "Planning only until reviewed and separately authorized; no scope or grant expansion"],
    "tasks": ["1.1", "1.2", "1.3", "2.1", "2.2", "3.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Verification

Run affected supervisor, packaging, well-known skills, release notes and documentation suites; `npm run build`; `openspec validate --all --strict`; `node scripts/validate-openspec-metadata.mjs --require-issue`; and `npm run check:candidate -- --base origin/main --json`. Preserve duration parity, behavioral, security and aggregate coverage evidence.
