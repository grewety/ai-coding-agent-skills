---
metadata_version: 1
artifact: proposal
change: fix-supervisor-state-read-order-race-01m96d6r3qywp9yyyms4kz09bw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/253
---

## Why

Live polling can report `Partial unbound supervisor state` during a valid launch because concurrent reads can observe a worker record published after the supervisor record was read as absent. The same failure surfaced in the Linux runtime tests in [CI run 47690801935](https://github.com/grewety/ai-coding-agent-skills/actions/runs/47690801935/job/146212625203).

## What Changes

- Read Linux supervisor records sequentially in reverse publication order so one observation cannot miss a required predecessor solely because publication advanced during the read.
- Preserve existing fail-closed checks for a genuinely absent required record, malformed or unsealed state, mismatched bindings or process identity, and invalid native wait or settlement evidence.
- Exercise the production reader with deterministic asynchronous ordering and missing-record controls. Adding polling sleeps or retries is outside scope.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exclusive-worker-runtime` defines consistent observation of published supervisor state during startup and recovery.

## Impact

Phase 2 source and behavioral test edits are limited to `implementer-supervisor.mjs` and `tests/implementer-runtime.test.mjs`. Package and bundle patch bumps include the mechanical version pins listed in the design. The existing record format, writer, callers, and Windows Core route require no migration. The orchestration package must stay at 50 files with each script at or below 55,000 bytes.

Phase 1 authorizes the local planning commit. The prescribed read order and staged authority use Task-Guided execution. Phase 2 requires charter-v1 acceptance, frozen-plan approval, and a separate bounded implementation grant. Publication, hosted checks, and integration require their applicable separate authority.
