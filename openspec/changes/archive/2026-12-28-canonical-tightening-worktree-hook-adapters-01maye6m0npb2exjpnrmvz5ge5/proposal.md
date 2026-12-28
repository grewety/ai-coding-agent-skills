---
metadata_version: 1
artifact: proposal
change: canonical-tightening-worktree-hook-adapters-01maye6m0npb2exjpnrmvz5ge5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1151
---

# Canonical, tightening-only worktree hooks

## Why

Opt-in lifecycle hooks currently use a native-only configuration and are loaded separately for invocations. A stable, validated snapshot and a tightening-only policy seam make explicit adapter inputs safer and deterministic.

## What Changes

- Normalize explicit native, Cursor, Claude Code and Codex hook inputs to canonical bindings; reject unsupported or ambiguous inputs and unsafe effects and executables.
- Finalize and deeply freeze the active configuration at startup, with a SHA-256 digest for cross-process verification; apply verdicts without weakening base protections, with unconditional execution failure handling and strict verdict handling.
- Extend offline lifecycle tests while preserving native CLI behavior, direct execution and zero implicit hook execution.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This bounded tooling hardening uses `scope_specs: none` and `skip_specs: true`; prescribed ordering and authority select Task-Guided execution.

## Impact

Prospective exact `scope_paths`:

- `openspec/changes/canonical-tightening-worktree-hook-adapters-01maye6m0npb2exjpnrmvz5ge5/**`
- `scripts/worktree-lifecycle.mjs`
- `scripts/worktree-lifecycle-helpers.mjs`
- `tests/worktree-lifecycle.test.mjs`
- `docs/autonomous-workflow-guide.md`
- `scripts/AGENTS.md` only for an optional concise one-line ownership update.

No edits to skills, marketplace, README, CHANGELOG, shard weights or shard tests. No new dependencies, implicit vendor discovery, installation, external runs or publication. Native schemaVersion 1 and existing four-stage CLI invocations remain compatible. Phase 1 permits only uncommitted drafts in the change directory. Implementation requires accepted charter review, exact plan approval and a separate bounded grant; protected finish and external actions require separate authority.

Standing brief-seal ceilings are `maxMinutes: 120`, `maxReviews: 12`, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds, subject to tighter remaining limits. Hold on unknown usage or material drift.

## Review charter

```json
{
  "charter": {
    "clauses": ["Explicit validated adapters", "Immutable startup snapshot", "Tightening-only decisions", "Native compatibility and offline verification"],
    "boundaries": ["Read-only sandbox cannot execute shell commands or rehash external files", "Planning only until reviewed and separately authorized; no scope or grant expansion."],
    "tasks": ["1.1", "1.2", "1.3", "1.4", "2.1"],
    "gates": ["Affected suites", "Build", "Strict OpenSpec", "Issue metadata", "Candidate"]
  }
}
```

## Verification

```sh
node --test tests/worktree-lifecycle.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```
