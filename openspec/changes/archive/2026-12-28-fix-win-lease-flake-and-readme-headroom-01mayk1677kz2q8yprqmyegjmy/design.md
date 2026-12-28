---
metadata_version: 1
artifact: design
change: fix-win-lease-flake-and-readme-headroom-01mayk1677kz2q8yprqmyegjmy
---
# Design

## Context

The preclaim fixture first writes the current process as owner and asserts `Outstanding runner lease`; it then uses a just-exited child PID for recovery. The runner probes with `process.kill(pid, 0)` and treats only `ESRCH` as absent. The candidate checker warns at 15,200 README bytes and compares the test-file inventory with platform shard weights. See the proposal for scope and authority.

## Goals / Non-Goals

**Goals:** Make stale-owner selection deterministic and restore README headroom without changing behavior or losing guidance.

**Non-Goals:** Changing lease implementation, operating-system process semantics, test scheduling, packaged skills, or capability requirements.

## Decisions

1. Add a local bounded `findUnusedPid` helper in the existing test module. Probe a deterministic descending sequence of high positive signed 32-bit candidates divisible by four (for example starting at 2147483644), using `process.kill(candidate, 0)`. Return only when it throws `ESRCH`; on success or `EPERM` the PID is not proven absent, so try another; `EINVAL` and other unexpected errors must never be accepted and should fail descriptively. If the bounded sequence is exhausted, fail descriptively. Apply the same rule on Windows and POSIX, not a platform-specific assumption. Do not spawn a child to obtain its PID. Keep the existing live `process.pid` rejection before writing the chosen stale owner, then retain all takeover and challenge assertions. A fixed PID without probing or accepting any thrown error would weaken the fixture.
2. In README's **How It Works**, **Environment Setup**, **Install with Claude Desktop**, **Choose a Skill / Bundle**, **Start a delivery wiki**, and **Learn More**, shorten redundant explanatory prose where existing linked guides already cover details; preserve all link targets, table rows, version pins, commands, safety and authority language, and assertions in documentation, release-notes and skills tests. Avoid packing lines or deleting invariants. Compare links, tables and commands against the base and measure raw UTF-8 bytes at no more than 14,750. If these sections cannot supply safe savings, find other redundant prose under the same constraints rather than removing required content.
3. Keep the helper in the existing `.mjs` fixture and retain all 84 `*.test.mjs` files and shard weights. Existing affected suites and candidate checker test coverage and inventory; run the proposal's full gates after authorized implementation.

## Risks / Trade-offs

- A PID can theoretically be allocated between probe and lease acquisition → use high candidates and probe immediately before writing the owner; do not claim absolute race freedom or weaken the live check.
- Platform liveness probes can be inconclusive → only `ESRCH` qualifies; fail closed on unexpected errors and exhaustion. Verify on Windows when separately authorized and available.
- Prose reduction can silently drop meaning → compare against the original and preserve all links, commands, rows, pins and tested assertions; run the affected documentation suites.

## Migration Plan

No data migration or deployment is needed. If the implementation causes regressions, revert the scoped fixture and README edits together or individually in an authorized follow-up; retain the original lease runner and existing coverage. Re-run affected gates after rollback.
