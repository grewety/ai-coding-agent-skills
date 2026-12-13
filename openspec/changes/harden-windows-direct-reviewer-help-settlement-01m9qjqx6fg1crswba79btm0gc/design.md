---
metadata_version: 1
artifact: design
change: harden-windows-direct-reviewer-help-settlement-01m9qjqx6fg1crswba79btm0gc
---

# Design

## Context

PR #914 retained only the generic fallback. A worker timeout or late pipe normally returns an explicit result. A Job query with unequal assigned and returned counts instead raises OSError, and the parent discards both nonzero helper status and the error envelope. This explains a possible loss of settlement evidence but cannot establish which exception occurred historically.

## Goals / Non-Goals

Preserve containment, capture quotas, descendant grace, deadlines and strict metadata success. Avoid new retries of the reviewer, longer sleeps, live race probes and changes to other backends' settlement rules.

## Decisions

On `win32`, only native metadata probes in `observeDirectRuntime` select the pending adapter with `metadata: true`. These cover version (`--version`), help (`--help`) and the conditional Claude `--max-turns` parser check. The initial `observeSupervisor` probe and supervised packet execution in `runDirectPacket` call `superviseReview` without that flag. Both invoke the shared, byte-identical `review-direct-supervisor.py` directly and fail closed on incomplete Job evidence.

Treat an incomplete Job list as pending in both membership checks. Reuse bounded polling and require fresh complete observations. Keep invalid IDs and unrelated API errors fatal. Persistent uncertainty follows existing termination and settlement checks. Never infer an empty Job from a partial list.

Classify launch, watchdog, helper exit and malformed response failures at the parent. Carry safe fixed error categories, native numeric errors and available exit information separately from worker captures. Bound helper diagnostics and exclude raw arguments, payloads, paths and secrets. Preserve the success schema and expose failure detail at the metadata check.

## Risks / Trade-offs

Transient uncertainty may consume the remaining grace. Use a mocked kernel and clock to cover recovery and exhaustion. Simulate helper failures with controlled streams. Retain the native synthetic replay and packaging suites. Revert the local package changes together if acceptance fails.
