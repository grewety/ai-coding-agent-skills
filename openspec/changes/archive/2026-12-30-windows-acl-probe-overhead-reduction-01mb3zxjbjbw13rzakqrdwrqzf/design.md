---
metadata_version: 1
artifact: design
change: windows-acl-probe-overhead-reduction-01mb3zxjbjbw13rzakqrdwrqzf
---
# Design

## Context

Both 14,434-byte copies run a synchronous cold probe for private directories and owner-only reads. Recovery can verify the same directory twice around a publication. Each check protects a distinct point in time. The reviewer package demonstrates a synchronous worker bridge but has different path and principal rules. Supervisor already ships 50 files and wiki sync ships 57.

## Goals / Non-Goals

Amortize startup within a healthy caller while retaining synchronous failure behavior and independent package installation. Preserve node identity, hard-link, replacement, recovery and retry checks around the probe. Avoid a shared daemon, verdict cache or cross-package import. Leave Git discovery, process identity, pipeline batching and the tick clock unchanged.

## Decisions

### Keep the reader inside each copy

Use `new Worker(new URL(import.meta.url), { workerData: { windowsAclSystem: system }, execArgv: [] })` only at the first Windows check with an absolute SystemRoot. Call `worker.unref()`. Enter the server only under `process.platform === "win32" && !isMainThread` with valid absolute worker data. Ordinary import and POSIX operation allocate no worker or child. Resolve System32/WindowsPowerShell/v1.0/powershell.exe directly below that root. Hide the window, disable profiles and interaction, use fixed command text and piped stdin/stdout with ignored stderr. Supply only SystemRoot, WINDIR and PSModulePath derived from the same root.

### Recreate every custody observation

Send a request ID and separately Base64-encoded UTF-8 directory and optional file fields on one stdin line. Validate field count and decoding before use. Keep normalized plain Windows paths without extended prefixes or command interpolation. For each frame walk from `[IO.DirectoryInfo]::new($dir)` through every `$entry.Parent`, rejecting `[IO.FileAttributes]::ReparsePoint` at each step. For a supplied leaf construct `[IO.FileInfo]::new($leaf)` and reject its reparse bit too. Read GetAccessControl on that file, otherwise on the original directory.

Obtain WindowsIdentity anew. Require the owner SID in `@($user, $identity.Owner.Value)` where user is the current user SID. Inspect GetAccessRules with both explicit and inherited entries as SIDs. Every Allow must name one of those two SIDs, SYSTEM (S-1-5-18) or Administrators (S-1-5-32-544). No TrustedInstaller exception or rights-mask filtering. Deny on observation errors. Keep request variables local to prevent a prior leaf or verdict persisting.

### Bound failures and child lifetime

Serialize one outstanding request per worker. Give it a fresh SharedArrayBuffer status word and unique generation and sequence identity. Accept only one complete matching allow or deny line, flush immediately and reject unexpected, oversized, duplicate or idle output. Use atomic compare-and-exchange and notification for a single terminal result. Only explicit allow succeeds. A normal denial keeps a healthy reader warm.

Bound cold startup including the first response at 20 seconds and warm requests at 10 seconds. Enforce worker timers and a bounded Atomics.wait in the caller. On timeout, stream failure, worker or child error, invalid output or changed or missing SystemRoot, return false, invalidate that generation and retire its child. Ignore callbacks from retired workers. Recreate on a later valid call with fresh state. Never retry a failed decision as success.

On retirement or parentPort close end child.stdin, allow a short bounded grace period, force-kill on stall and confirm exit before releasing the worker. Use a bounded shutdown acknowledgement and terminate a stuck worker. Worker callbacks alone cannot guarantee cleanup after abrupt teardown. Include an independent child-side parent lifetime guard using a retained parent process handle and a watchdog independent of the ACL loop. Bound outstanding work even on worker loss, and exit on stdin EOF. Verify cleanup by process identity, avoiding kills by recycled PID. Block acceptance if any orphan survives.

### Test through the same module instance

Implement module-scoped `withWindowsAclTransportForTests` with explicit callback injection, isolation against overlapping use and restoration in finally after synchronous throws or awaited completion. Expose the protocol coordinator to fake streams and clocks inside that scope on every OS without changing production platform selection. Provide no environment, argv or acquireTick fault override.

In wave-train-runner-tick.mjs replace the Windows SUPERVISOR_PRIVATE_LEAF execFileSync mock. Delegate unrelated checks to the real verifier. Turn over only the target lock immediately before returning false. Removed and replaced nodes yield contention, an unchanged node raises the unsafe permissions error. Check surviving contents after restoration. Retain the POSIX branch and atomic replacement, retry and revocation tests.

## Risks / Trade-offs

- Protocol races could leak an allow. In record-io-containment.test.mjs drive real coordinator logic with split frames, Unicode and spaces, optional leaf transitions, malformed and unsolicited lines, late replies, stalled startup and warm calls, child and worker failures, changed roots and restart. Assert exact spawn environment, bounded kill, fresh requests and no import-time launches.
- Native ACL behavior needs real NTFS. In isolated Windows fixtures test ancestor junctions, leaf reparse points, unexpected owners, explicit and inherited unauthorized grants including minimal rights, and safe → revoked → restored access on one warm reader for directory and leaf. Record reasons for missing native prerequisites. Exercise idle exit, forced shutdown, worker loss and stalled child in disposable callers. Track exact child identities and assert disappearance within the cleanup bound. Keep fixture cleanup independent of assertions.
- Short-lived callers limit the gain. Under separate authority compare matched baseline and candidate revisions on blacksmith-4vcpu-windows-2025 with identical Node, instrumentation, fixture inventory and four-way child concurrency. Record tick suite wall time, per-process cold launches and repeated probe counts, including every spawnSync tick --once child. Compare against the proposal target using paired data. The historical 19m 42s is context only. Report shortfalls before finish.

## Migration Plan

Ship both copies together using existing shared-script, containment, Supervisor runner and candidate checks for identity. Keep each below 50,000 bytes, review the advisory 900-line threshold and add zero package files. Update the category custody guidance at net zero bytes, checking the full instruction chain. Preserve root companion mappings and adjust root guidance only if affected.

Advance release-train-supervisor 1.34.0 → 1.35.0, wiki-delivery-sync and @grewety/delivery-wiki 1.44.0 → 1.45.0 and marketplace delivery-operations 1.61.0 → 1.62.0. Synchronize scaffold pins, changelog, README, all four scoped guides and affected packaging, release, installer, documentation and delivery fixtures. Verify the built CLI mirror and bundle isolation.

Run the proposal gates on Linux and affected native suites under applicable authority. Require explicit operator request for full unsharded Windows npm test. Before finish compare aggregate V8 line, branch and function coverage separately against matched Windows, macOS and Linux baselines with identical inventory and instrumentation. Each measure must meet or exceed baseline. Require successful hosted Verify skills tests and build on Ubuntu, macOS and Windows plus Aikido. No hosted run is part of drafting.

If custody, cleanup or parity fails, hold rollout. Restore the cold verifier in both packages together with matching tests and distribution pins under separate authority. No record migration is needed.
