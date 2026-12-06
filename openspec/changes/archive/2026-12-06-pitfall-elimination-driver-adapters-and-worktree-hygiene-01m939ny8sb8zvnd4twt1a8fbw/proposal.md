---
metadata_version: 1
artifact: proposal
change: pitfall-elimination-driver-adapters-and-worktree-hygiene-01m939ny8sb8zvnd4twt1a8fbw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/223
---

## Why

Recurring adapter command mismatches, swallowed terminal input and stale worktree registrations require manual recovery during Driver dispatch and closeout. The Supervisor should enforce the corresponding safeguards at the command boundary.

## What Changes

- Add private short-pointer dispatch, qualified Orca terminal reuse and distinct reply and send argument builders. Guard Codex startup and Windows private-directory custody.
- Harden dynamic Supervisor file I/O and add ordered, idempotent retirement for Orca, Herdr Core and explicitly selected Git-only worktrees.
- Add linked-worktree scanner fallback, complete exact-head PR check settlement and verified squash author email handling.
- Check project companion declarations and test inventories before plan freeze.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision`

## Impact

Use the existing Supervisor package and compatible adapter entrypoints. Operator approval, phase grants, protected publication and wiki closeout retain separate authority. Phase 1 ends at strict validation, the local plan-only commit and zero-finding charter review. Implementation and publication have separate authorization.

### scope_paths

- `skills/delivery-operations/release-train-supervisor/`
- `skills/delivery-operations/AGENTS.md`
- `AGENTS.md`
- `README.md`
- `.claude-plugin/marketplace.json`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/openspec-workflow.md` (delivery-operations and Supervisor version pins only, union-merged by the Supervisor on rebase with #222)
- `tests/delivery-operations.test.mjs`
- `tests/herdr-selection.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/documentation.test.mjs`
- `tests/release-notes.test.mjs`
- `openspec/specs/release-train-supervision/spec.md` (authorized promotion)
- The native change directory and its record-only archive relocation under `openspec/changes/`.

Wave 4A owns `skills/software-development/**`, `skills/autonomous-ai-agents/**`, `docs/claude-reviewer.md`, `docs/worker-runtime.md` and all other changes to `docs/openspec-workflow.md`. Upstream binaries and installed profiles are outside scope. Prune tagged downstream wiki pitfalls on shipment under separate wiki authority.
