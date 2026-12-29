---
metadata_version: 1
artifact: proposal
change: wave-cli-error-01mazhhg00xkm2e523mtbmbh8q
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1199
---
# Proposal

## Why

Worktree review rejects a standalone Codex executable installed under the operator's `.codex/packages` directory, including when reached through a symlink, because its resolved parent overlaps a private profile. This prevents a supported local installation from launching the sandbox.

## What Changes

- Permit the minimum necessary access to an installed sandbox or reviewer executable within a private profile while maintaining denial of operator credentials and other private profile contents.
- Add isolated regression coverage for a symlinked standalone installation and denied private files, and synchronize affected package versions and distribution companions.
- Preserve existing supported executable layouts and fail closed where safe isolation cannot be verified.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This corrects local reviewer tooling without changing spec requirements; `skip_specs: true` applies.

## Impact

The work affects the direct worktree reviewer and supervisor launcher, their runtime tests, reviewer skill packaging and documented distribution versions. No spec files, wiki-delivery-sync files, external runs, installed profiles, publication, or unrelated parallel-wave changes are in scope. This draft grants no implementation, commit, or protected finish authority.

## Scope paths

```yaml
- skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs
- skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs
- skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md
- skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md
- skills/autonomous-ai-agents/AGENTS.md
- .claude-plugin/marketplace.json
- CHANGELOG.md
- README.md
- AGENTS.md
- docs/environment-preparation.md
- docs/claude-installation.md
- docs/claude-reviewer.md
- docs/openspec-installation.md
- docs/openspec-workflow.md
- docs/worker-runtime.md
- tests/review-direct-runtime.test.mjs
- tests/claude-packaging.test.mjs
- tests/well-known-skills.test.mjs
- tests/release-notes.test.mjs
```

`tests/release-notes.test.mjs` is limited to updating the `autonomous-implementation-review | 0\.41\.0 | 45` and `autonomous-orchestration | 1\.31\.0 | 1` version assertions; retain file count `45` unless package inventory changes. It is a declared `parallel_companions` file for #1200, already integrated in the base. Document bounded executable access concisely in `docs/claude-reviewer.md` and the scoped worker handoff reference.
