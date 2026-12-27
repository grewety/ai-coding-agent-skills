---
metadata_version: 1
artifact: design
change: herdr-driver-space-placement-01mavn0ec710s97s0rqhrjygp6
---

## Context

The Windows runner already checks live caller identity and matching workspace labels. Its native placement fallback can leave a Driver outside the project. POSIX operators assemble the command manually.

## Goals / Non-Goals

Give supervised interactive Drivers the same verified placement on both platforms. On Windows require a space for regular `direct: true` interactive Drivers. Keep native placement available to non-direct runs including `route: "plain"`, `readOnly: true` reviews, rotation and isolated tests.

## Decisions

Extract the resolver into `herdr-core-launch.mjs`. Use a shared argument builder and readback check in the direct helper and regular Windows Driver path. Keep Windows worktree, attempt, prompt and process verification with the existing lifecycle. Use argv arrays without a shell and keep placement options before the child separator.

Read only the live caller matching the requested address on the qualified attachment. Validate both labels and any explicit override. Inherit the workspace only for the same verified space. Without a trusted space or valid override, stop before launch.

## Risks / Trade-offs

A failed readback may leave a running terminal. Report its handle for custody reconciliation and stop before sending further input or retrying. The standalone helper leaves the terminal running. Windows runCoreLifecycle may tear down a proven owned terminal after rechecking identity with `checkSpace: false`, retaining its binding in evidence. Never close an unverified terminal. Exercise these cases using synthetic Core responses.
