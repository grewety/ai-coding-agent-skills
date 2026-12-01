---
metadata_version: 1
artifact: proposal
change: macos-tmpdir-realpath-and-platform-test-guards-01m8pz4w4f490tq9z2gybg78e7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/126
---
# Native macOS test-suite portability

## Why

The native Apple Silicon qualification in change `macos-native-skill-qualification-01m8fg1yy53ph8jweg2vj8zns5` reported 497 passes with an aliased temporary path and 588 with a canonical path, out of 703 tests. The canonical rerun still had 102 failures, including tests that invoke the Linux-only worker supervisor. Phase 2 reproduced a separate macOS Direct-CLI supervisor failure under parallel and serial fixture execution. A bounded scratch trace observed Darwin returning EPERM during the process-group poll and cleanup of a reviewer child. Both temporary-path configurations need zero failures on the corrected revision.

## What Changes

- Canonicalize disposable temporary fixture roots before passing them to helpers that require canonical workspace paths. Preserve deliberate tests of symlinked and noncanonical inputs.
- Skip tests that actually require Linux kernel behavior on other hosts, with a reason. Keep portable cases active and test both worker entry points' refusal on simulated `darwin` and `win32` with valid input and no partial state.
- Correct the macOS no-fork Direct-CLI path so supervision follows the original child and proves its exit and pipe settlement without using global process-group visibility as an exit signal. Preserve the hard process-creation limit and all fail-closed controls.
- Requalify the full test suite on Linux and on the designated native Apple Silicon runner under aliased and canonical `TMPDIR` settings. Record observed test counts, build and isolated installation results, and the host custody evidence.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `macos-qualification` requires a full-suite qualification across both temporary-path forms with explicit platform exclusions and retained evidence.
- `exclusive-worker-runtime` requires early non-Linux refusal by the bounded worker and foreground implementer entry points.
- `contained-independent-review` defines original-child custody and settlement for the macOS no-fork reviewer.

## Impact

- Test and fixture scope is limited to `tests/agent-setup.test.mjs`, `tests/bounded-worker.test.mjs`, `tests/delivery-preflight.test.mjs`, `tests/delivery-runtime-setup.mjs`, `tests/direct-edit-custody-fixtures.mjs`, `tests/gate-capture.test.mjs`, `tests/git-fixture-template.mjs`, `tests/implementer-claims.test.mjs`, `tests/implementer-runtime.test.mjs`, `tests/implementer-sandbox.test.mjs`, `tests/item55-pr-fix-lineage.test.mjs`, `tests/low-touch-delivery.test.mjs`, `tests/low-touch-review.test.mjs`, `tests/openspec-integration.test.mjs`, `tests/planning-boundary.test.mjs`, `tests/protected-finish.test.mjs`, `tests/review-command-fixture.mjs`, `tests/review-git-safety.test.mjs`, `tests/review-direct-fixture.mjs`, `tests/review-direct.test.mjs`, `tests/review-incremental.test.mjs`, `tests/run-implementer.test.mjs`, `tests/terminal-adapters.test.mjs`, `tests/test-shards.mjs`, `tests/worker-handoff.test.mjs`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`, and `tests/fixture-durations.json`.
- Runtime source scope is limited to `skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-direct-supervisor.py`. Use the existing bounded-worker and foreground implementer refusals. Add deterministic supervisor controls in the scoped reviewer fixtures and the authorized Git-index test coverage.
- Update the three current capability specs and the native qualification observations in `docs/configurable-backends.md` and `docs/claude-reviewer.md`. Bump the reviewer `SKILL.md` and affected `.claude-plugin/marketplace.json` bundle and synchronize their current version references in `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md` and `docs/worker-runtime.md`. Adjust `skills/autonomous-ai-agents/AGENTS.md` and the packaged `references/review-candidate.md` if needed to keep the runtime contract accurate.
- The parallel change owns `tests/documentation.test.mjs` and `openspec/specs/openspec-integration/spec.md`. Runtime path validation, Linux containment and existing native Direct-CLI controls remain hard invariants. Non-Linux worker execution, broader host support, and live macOS reviewer qualification are outside this change.
- The successor plan requires an independent charter review, a plan-only freeze, fresh exact supervisor approval, and a separately bound execution grant. Preserve the original approval, source commits and qualification evidence. The native runner and paid candidate review require authority bound to the successor execution. Publication and integration remain a later operator decision.
