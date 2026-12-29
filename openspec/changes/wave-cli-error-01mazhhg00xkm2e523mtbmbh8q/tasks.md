---
metadata_version: 1
artifact: tasks
change: wave-cli-error-01mazhhg00xkm2e523mtbmbh8q
---
# Tasks

## 1. Secure worktree review compatibility

- [x] 1.1 Deliver the bounded executable access and fail-closed sandbox behavior described in the design, with isolated regression coverage, synchronized package versions and applicable documentation and distribution companions; verify executable access and profile denial, run affected suites (`tests/review-direct-runtime.test.mjs`, `tests/review-git-safety.test.mjs`, `tests/review-candidate.test.mjs`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`, `tests/release-notes.test.mjs`, and `tests/documentation.test.mjs`) and the repository verification gates, and report any unverified native platform behavior.

## Approved implementation scope

- `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-worktree.mjs`
- `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.mjs`
- `skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md`
- `skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md`
- `skills/autonomous-ai-agents/AGENTS.md`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `AGENTS.md`
- `docs/environment-preparation.md`
- `docs/claude-installation.md`
- `docs/claude-reviewer.md`
- `docs/openspec-installation.md`
- `docs/openspec-workflow.md`
- `docs/worker-runtime.md`
- `tests/review-direct-runtime.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/release-notes.test.mjs`

Changes to `tests/release-notes.test.mjs` are strictly limited to the `autonomous-implementation-review | 0\.41\.0 | 45` and `autonomous-orchestration | 1\.31\.0 | 1` version assertions; retain file count `45` unless the package inventory changes. This test is a declared `parallel_companions` file for #1200, already integrated in the base. Document bounded executable access concisely in both `docs/claude-reviewer.md` and `skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md`.

The repository gates include `node --test tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue`, and `npm run check:candidate -- --base origin/main --json`. Run `node --test tests/release-notes.test.mjs` and affected runtime and packaging suites as well, following native verification requirements. Preserve separate approval and grant boundaries; publication and external runs require their own authority.
