---
metadata_version: 1
artifact: proposal
change: windows-herdr-implementer-runtime-multiplexing-01m939hvt215m4r9vv7nvxkceq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/229
---
# Explicit Windows Herdr Core implementer runtime

## Why

Native Windows Herdr Core currently supports qualified Supervisor terminal transport and read-only orchestration observation. Drivers need an explicitly selectable regular exclusive implementer route with the same assignment, request and settlement custody as the existing exclusive worker workflow.

## What Changes

- Admit native Windows PowerShell with a qualified Herdr Core `hc.exe` 0.1.23 or later as the outer terminal for one exclusive implementer.
- Require explicit selection, exact host and client qualification, fresh Core and terminal identity readback and original-attempt settlement. Keep Codex the default implementer and preserve historical backend pins.
- Deliver prompts through stdin or an owner-private request file and keep `prohibitMultiplexers: true` for the worker. Preserve direct-process defaults and platform guards.
- Verify the bounded disposable native pilot separately from offline three-OS verification.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exclusive-worker-runtime` gains the explicitly selected native Windows Core route.

## Impact

- Phase 1 writes only this change's five native planning files and makes one local plan commit for exact charter review. Implementation and the live pilot require separate authority. Protected publication and integration require their own grant.
- Phase 2 scope includes this change, `openspec/specs/exclusive-worker-runtime/spec.md`, the `autonomous-implementation-review` and `openspec-delivery` package trees and their category AGENTS.md files, plus `docs/worker-runtime.md`, `docs/delivery-operations.md`, `docs/openspec-workflow.md` and `docs/claude-installation.md`.
- Tests in scope are `tests/herdr-pane-state.test.mjs`, `tests/herdr-lifecycle-watch.test.mjs`, `tests/implementer-runtime.test.mjs` and `tests/documentation.test.mjs`. Shared companions are `.claude-plugin/marketplace.json`, `README.md`, `AGENTS.md`, `tests/claude-packaging.test.mjs` and `tests/well-known-skills.test.mjs`. Reconcile shared lines and version increments with Wave 5B before candidate review.
- Exclude `skills/delivery-operations/**`, `openspec/specs/openspec-integration/spec.md`, replacement of the existing Linux/macOS direct-process defaults, any Windows standalone Herdr or new worker-client qualification by inference, and weaker private path or symlink checks.
