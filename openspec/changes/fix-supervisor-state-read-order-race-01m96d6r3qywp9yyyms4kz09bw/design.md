---
metadata_version: 1
artifact: design
change: fix-supervisor-state-read-order-race-01m96d6r3qywp9yyyms4kz09bw
---

# Design

## Context

The Linux supervisor publishes sealed records in causal order as lifecycle events occur. The order is `supervisor.json` → `worker.json` → `delivered.json` → `session.json` → `wait.json` → `resumed.json` → `settlement.json`. Session and native wait records depend on the events the worker emits. The current reader awaits settlement, then starts the other six reads concurrently. The remaining reads can observe different points in publication order and report a false integrity failure.

## Goals and scope

Correct the Linux observation path in `supervisorState()` for foreground polling and original-attempt recovery. Preserve the existing state keys, record formats, optional-record handling, sealed-file validation, size limits, and diagnostics. The Python writer, separate Windows Core reader, polling intervals, and retry policy are outside scope.

## Decisions

### Await each read in reverse causal order

Read `settlement.json` → `resumed.json` → `wait.json` → `session.json` → `delivered.json` → `worker.json` → `supervisor.json`. Finish each read before starting the next and keep the existing 24 MiB settlement limit. A later record that is visible when read has already had its required predecessors published. Reading those predecessors afterward removes the timing gap that caused the false integrity error. A record published after its read can appear on the next poll.

Keep the existing binding, process birth identity, supervisor identity, native session, wait, resolution, and settlement checks. A dependent record without its required predecessor still fails, including worker without supervisor, wait without session, resumption without wait, and settlement without worker. An optional native event can remain absent where existing checks permit it. The bounded sealed-read handling in `readState()` continues to apply. No polling sleeps or retries are added.

### Verify the reader with deterministic asynchronous controls

Use the existing test file to exercise the production `supervisorState()` with controlled asynchronous reads and synthetic sealed record fixtures. Assert both the exact seven-record sequence and that each read completes before the next begins. Model valid startup by beginning with no launch records, making the worker read report absence, and advancing the fixture through supervisor and worker publication before the supervisor read. The first observation can report only the supervisor. A subsequent observation must see both. Verify the ordering control fails against the old concurrent reader.

Use fixed fixture states to verify rejection for each genuinely missing required predecessor. Supply valid bindings and identities in the other records so each assertion reaches the intended guard. Retain the malformed-record, binding, and process identity checks. Use promise coordination with guaranteed cleanup or another deterministic async control. Raw filesystem races, live worker launches, sleeps, and scheduling guesses have no role in the regression.

### Maintain package limits and version pins

Bump `autonomous-implementation-review` from `0.37.4` to `0.37.5` in its `SKILL.md` and `autonomous-orchestration` from `1.27.5` to `1.27.6` in `.claude-plugin/marketplace.json`. Update the same mechanical pins in `README.md`, `docs/claude-installation.md`, `docs/claude-reviewer.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `tests/claude-packaging.test.mjs`, and `tests/well-known-skills.test.mjs`. Limit edits to shared companions to these exact pin changes so Wave 9B can update its own pins independently.

The orchestration package already contains 50 files. Add zero package files and verify that each script is at most 55,000 bytes. Keep the delivery and Supervisor packages, `docs/delivery-operations.md`, `tests/documentation.test.mjs`, and `tests/delivery-operations.test.mjs` outside the edit scope.

## Risks and verification

An observation can lag publication by one poll. The sequence guarantees that a visible dependent record cannot be paired with a timing-induced miss of its required predecessor. Corrupt or genuinely missing evidence remains an integrity failure. Preserve caller outcomes and check the regression together with the existing Linux lifecycle and recovery cases.

After implementation approval, verify focused runtime and packaging tests, strict OpenSpec and metadata validation, reference tests, the full local test suite, and the distribution build. Require independent exact-candidate review before finish readiness. Final acceptance requires the full hosted test and build jobs on Linux, macOS, and Windows plus a passing Aikido check under separately granted authority.
