---
metadata_version: 1
artifact: design
change: reviewer-top-scripts-pure-helper-split-01m9nc59qswb07ewa39ve9d9tg
---

## Context

The reviewer must retain exact parsing failures, packet evidence and telemetry semantics. Several smaller worker helpers already depend on review inputs.

## Decisions

Keep Git, filesystem and process operations in place. Separate decoding of Git output from the commands that obtain it, and isolate usage parsing and native error classification. Use existing runtime inventory members and re-export the same functions. Load the implementer runtime only on command invocation to avoid a static dependency cycle.

## Risks and verification

Check malformed and successful inputs, export identity, direct CLI startup, script sizes and added sinks. Run the targeted reviewer and packaging shard, strict OpenSpec validation, issue metadata validation, build and candidate checks. Independent review and publication remain with the Supervisor.
