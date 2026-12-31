---
metadata_version: 1
artifact: design
change: tick-guard-init-contention-race-fix-01mb47erpcww0sbpt54fc3mpt3
---
# Design

## Context

`acquireTick` catches only EEXIST from guard creation and dereferences a possibly absent record. The no-replace publisher links a complete staged file before unlinking its temporary name. During this interval the destination can fail the single-link check even before another writer attempts its own link. The existing parallel loop releases leases immediately, so it cannot count owners during one held interval.

## Goals / Non-Goals

Handle first use of both guard names across Linux, macOS and Windows. Preserve fail-closed reads, lock ownership checks, abandoned-owner recovery and release. Keep cleanup changes local to the test fixture.

## Decisions

### Confine retries to guard initialization

Keep root inspection and name allowlisting in `runner-tick.mjs`. Delegate the guard path to an asynchronous helper beside `record` and `save` in `runner-wrapper.mjs`. This removes logic from a 899-line script without adding a 51st package file.

1. Recheck the original private directory identity and inspect the leaf without following links. Only on absence attempt `save(guard, { version: 1 })` with replacement disabled. Direct exclusive creation would expose empty bytes.
2. On EEXIST or a possible publication conflict, revalidate the parent and leaf before retrying. Treat “Expected a confined regular file” during a staging link and “Redirected or missing directory” during publication as reasons to inspect again. Error text alone cannot establish safe custody. Reject changed parents, redirects, non-regular leaves and unrelated failures.
3. Require a fresh confined read even after successful publication. Retry a null read, ENOENT, identity turnover or Windows EBUSY with short increasing delays and a fixed attempt limit. Accept only `record(guard)?.version === 1` on a present record. Reject malformed JSON and wrong versions immediately.
4. After the final recheck return busy for unresolved benign turnover only. Surface persistent confinement or publication failures. Never read through multiple links, unlink a staging name or replace an invalid guard. Leave all subsequent lock transitions unchanged.

### Observe one ownership interval

Start independent Node children in a private scratch root. Wait for every ready signal, verify the guard is absent and broadcast a start message. Each child reports its acquisition result once. The owner waits for explicit release until the parent counts one lease and all remaining results strictly null. Fail on missing reports, timeout, exceptions or abnormal exits. Await release and clean exits, then acquire and release again. Reap children on failure before removing the fixture.

Exercise transient save failures and null reads with controlled interleavings. Include corrupt JSON, wrong version, redirection and persistent hard links as negative controls. Check unchanged bytes and links, retain the outstanding-hard-link result test and run existing recovery tests.

### Allow Windows handles to drain

Run `beforeRemove` once and preserve final cleanup. Keep positive literal `maxRetries` on every recursive `rmSync`. On Windows only, add a finite increasing delay between attempts for EBUSY, EPERM and ENOTEMPTY. Account for native retries in the total wait. Propagate all other errors immediately and rethrow the last failure on exhaustion. Exercise temporary, persistent and unrelated failures with isolated fixtures. Keep existing job exit assertions independent of removal success.

## Risks / Trade-offs

Longer retry windows increase tick and suite latency. Bound them independently and verify on all three platforms. A stalled publication may leave an unsafe link after the bound. Preserve that evidence for recovery. Check script sizes, package count and projected spec size before promotion. Coordinate Supervisor 1.36.0 to 1.36.1 and delivery-operations 1.64.0 to 1.64.1 with the scoped guides, indexes and release checks. Hold on conflicting parallel version edits.
