---
metadata_version: 1
artifact: design
change: aikido-change-guard-and-worker-test-hardening-01m8sr03mfrck8zv5cpkehh58e
---
# Design

## Context

The existing checkout observation inspects ignored paths and recognizes explicitly allowed generated outputs; other guard paths must enforce the same contamination boundary. Planning helpers already define finite inventory budgets, but the worker's contributor-controlled loading must be bounded before allocation and parsing. The teardown test uses a short grace period vulnerable to scheduling delays.

## Goals / Non-Goals

**Goals:** Preserve complete inventory and safe generated-output semantics while closing both guard gaps and making the worker test reliable under load.

**Non-Goals:** Changing terminal adapters, the publishing workflow, installed profiles, or review and publication authority. No active exploit or filesystem race PoC is used.

## Decisions

Use the existing Git ignored-status and safe generated-output policy on the affected cleanliness route, failing closed on malformed or unclassified results. A tracked-only status is insufficient because it misses dependency overrides. Apply explicit count, individual size and total size limits before reading worker inventory content, preserving existing inventory coverage and digest semantics; post-read checks alone do not bound allocation. Exercise boundaries and failures with synthetic fixtures and deterministic mocks. Preserve cross-platform behavior and avoid platform-specific assumptions.

Increase scheduling tolerance or synchronize the teardown fixture while retaining assertions for natural exit, survivor rejection, quota and timeout. Merely removing assertions would hide regressions.

## Risks / Trade-offs

- Legitimate ignored artifacts could be rejected → retain only explicit safe generated-output allowances and test both acceptance and rejection.
- Bounds could omit inputs or diverge from existing callers → enforce complete inventory and test at and beyond limits, including read failures.
- Wider timing windows can mask behavior → retain all outcome and quiescence assertions and the original worker limits.

## Migration Plan

No data migration is required. After separately authorized implementation, run focused regression tests, full project gates, package count and guard-size checks, and compare opengrep findings to main. Roll back by reverting the implementation if necessary; publication remains separately authorized.
