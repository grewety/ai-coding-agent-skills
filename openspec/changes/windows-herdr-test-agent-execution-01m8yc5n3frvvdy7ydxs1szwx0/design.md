---
metadata_version: 1
artifact: design
change: windows-herdr-test-agent-execution-01m8yc5n3frvvdy7ydxs1szwx0
---

# Design

## Context

The existing Windows Herdr route verifies Core terminal transport and retains read-only standalone behavior where native interaction is unqualified. The new opt-in test harness lives in the Supervisor package and can reuse its Windows discovery and identity rules while keeping test attempts separate from Driver sessions.

## Goals / Non-Goals

Give a native PowerShell 7+ operator a worktree-bound regular multiplexer and a repeatable isolated smoke test with observable launch, prompt, completion, evidence and teardown. This work assumes separate authority for live qualification and for later wiki writes.

## Decisions

- Require explicit Core or standalone selection and corroborate the executable, version, runtime attachment and requested interaction capability. For Core, pin the scratch session and configuration before querying or starting its runtime, then compare its identity with the operator's ambient runtime. Keep unqualified standalone interaction read-only. Environment hints are inputs to verification.
- Require an explicit profile before launch. The regular route verifies the approved linked worktree registration, canonical directory and applicable role/phase authority. It uses approved records, cache and client profiles, binds Core ID, address, creation time, PID and directory device/file identity, and leaves the worktree and approved state in place on teardown. Existing phase receivers still verify identity and authority. Long instructions use an attempt-bound private file pointer over a qualified non-argv transport. Direct implementer-runtime integration is deferred.
- In the test profile, allocate a private run directory, separate checkout, records/cache roots, test-only client homes and unique background terminal. Build a controlled child environment before launch. Resolve the five agent kinds explicitly and define their profile variables, default profile paths and authentication prerequisites from the installed client contract. Omit ambient personal profile selectors and credentials. Fail before launch when isolation or test-only authentication cannot be established. Pass Codex its Core-specific no-daemon option.
- Retain the owned runtime, terminal ID, launch marker and canonical cwd. Verify identity before input, evidence collection and teardown. Use an argument-preserving PowerShell startup without profiles and a bounded literal prompt. Check exact transport support before choosing a screen-integrated, plain-terminal or detached route. An idle fallback alone cannot establish completion. A detached route requires an attempt-bound handover or exit signal plus terminal readback.
- Bound both native waits and the outer process deadline. Keep structured output separate from diagnostics. Capture private, bounded transcripts and lifecycle evidence before the ownership-checked finalizer kills the Core terminal and removes its record, or closes an independently qualified standalone tab. After uncertain results, reconcile the original owned terminal before retry. Verify teardown, quarantine unreconciled scratch and report the exact failure.
- Keep fixture verification independent of paid clients and live terminal services. For separately authorized live runs covering both profiles, retain the exact Windows, PowerShell, Herdr and agent versions and prove launch, literal prompt, completion, evidence and teardown for both an integrated and a plain-terminal or detached route. Record unsupported combinations in the matrix.

## Risks / Trade-offs

- A CLI may derive configuration from Windows local or roaming state after a home override. Verify that every supported launch has a bounded profile and cache footprint, including any client-specific fallback.
- A timeout can leave children after the foreground shell exits. Reconcile tree and terminal settlement before releasing scratch. Keep failure evidence private and report any containment breach.
- A transport can return success before a prompt arrives. Correlate prompt and completion markers with the exact attempt and preserve dollar signs and apostrophes through the supported 650-character input boundary.

## Migration Plan

Ship the harness as an optional Supervisor package capability with the affected marketplace version and package inventories updated. Document prerequisites, the qualification matrix, and cleanup recovery. Existing Driver supervision requires no migration. Queue adoption of verified guidance in the companion wiki for separately authorized closeout.
