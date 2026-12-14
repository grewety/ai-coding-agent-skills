---
metadata_version: 1
artifact: design
change: onlyroutes-and-token-qualification-alignment-01m9ttgeh13pwa526d8e1jz7wx
---

## Context

The dry run reports a note without identifying its causes. The existing onlyRoutes probe checks the checkout and possible legacy locations independently.

## Goals / Non-Goals

Keep readiness read-only and preserve the approval boundary for updates. Preserve strict token admission and all runtime code.

## Decisions

Require the verified inventory in addition to the sole note. Reject mixed or unverifiable results. Keep the routes intact. Document the Supervisor's separately authorized host OAuth runner alongside the exact runtime digest requirement for token mode.

## Risks / Trade-offs

A CLI upgrade could change legacy detection. Limit this exception to 2.4.1. A new Claude binary can invalidate a token pin. Never transfer qualification between runners or binaries.

## Verification

Run the eight scoped suites, strict OpenSpec and issue metadata checks, build and candidate preflight against origin/main. Stop for Supervisor review before publication.
