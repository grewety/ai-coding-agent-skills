---
metadata_version: 1
artifact: design
change: observe-direct-runtime-post-leader-grace-01mb9gnzhyyerdyd5m8aw26jnh
---
# Design

## Context

`observeDirectRuntime` calls `superviseReview` from a private scratch directory. The Linux branch of `review-direct-supervisor.py` forwards the payload to `bounded-worker.py`. The latter defaults to zero grace and already supports bounded teardown. The supervisor currently omits the field. Windows uses a Job with an existing 250 ms bound and a metadata-only adapter for incomplete enumeration. Darwin prevents child creation.

## Goals / Non-Goals

Allow short-lived helpers to finish during successful capability discovery. Preserve failure reporting, scratch custody and reviewer isolation. Leave WSL interop settings, host schemas, authentication, shared supervisor scripts and ordinary worker defaults alone.

## Decisions

1. Select the probe by purpose at the trusted call site. Keep `metadata: true` for the Windows adapter. Distinguish normal help and version calls from the expected-code-1 Claude parser check, which also contains `--version`. Explicitly exclude that check from grace. For eligible metadata only, send `postLeaderGraceMs` capped at the smaller of 250 and remaining `timeoutMs`, following the worker handoff limit, along with `allowBrokenPipeGrace: true` so transient `SIGPIPE` from a helper writing after the clean-exiting leader closes its pipe settles cleanly within the window. Omit both fields otherwise. Never accept a caller-selected duration from host configuration.
2. Reuse the Linux worker's monotonic clock and subreaper. Only start the window on observed exit zero with outstanding children. Anchor expiry once at the earlier of the original deadline and observation plus grace. Finish immediately on verified natural settlement (including `SIGPIPE` only when `allowBrokenPipeGrace` is explicitly enabled on an eligible metadata probe). Repeated polls and new descendants cannot reset the window. Preserve cancellation, quota, timeout and non-`SIGPIPE` signaled-descendant failure handling (`SIGKILL`, `SIGTERM`, crashes). Keep group and adopted-child cleanup active and report quiescence separately from success. Retain scratch on uncertain settlement.
3. Preserve the native Windows Job deadline and pending enumeration rules without adding a second wait. Preserve Darwin noFork and unprivileged checks. A fixed sleep would delay childless probes and obscure early failures. Retrying preparation would repeat probes and risk exceeding the shared deadline.

## Risks / Trade-offs

- Timing tests can race. Use isolated synthetic CLIs and a child readiness handshake before leader exit. Exercise both version and help with a roughly 50 ms tail and a persistent child. Assert outcome, captured output, quiescence and child disappearance. Inspect payload selection directly for zero grace. Include failed exits, signal, cancellation, quota, short timeout and escaped process groups in worker and runtime coverage.
- Exercise preparation and receipt rejection with offline fixtures. Require unchanged proof for actual review packets. Run the Goal Contract gates including OpenGrep via the security suite and retain native Linux, Windows and macOS results and independent review under separate authority. Distinguish synthetic evidence from a live WSL2 observation.
- Keep the promoted spec below 45,000 bytes (base 39,229) and use a same-width version edit in SKILL.md (5,488 of 5,500 characters). Put operational detail in the handoff reference. Check both indexes, README, changelog, all scoped guides and packaging, distribution, release and documentation tests against the proposal's version split. Leave the five mirrors untouched.
