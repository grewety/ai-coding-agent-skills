---
metadata_version: 1
artifact: design
change: orca-driver-notification-suppression-and-supervisor-only-alerts-01m9ps9cznexbtjk75ydxbfg91
---

## Context

The pane host and Codex can each signal a completed turn. Core already suppresses host notifications.

## Goals / Non-Goals

Keep Driver progress observable through existing monitors and private handovers. Preserve grants, sandbox checks and client qualification. Exclude global preferences and changes to other launch adapters.

## Decisions

Append the fixed Codex override after validating caller options on both Core routes. Require coordinator custody on qualified Orca and isolated sound and toast controls on POSIX Herdr. Verify the Supervisor workspace before changing its attention state.

## Risks / Trade-offs

Shared settings can silence the Supervisor. Stop dispatch if isolation cannot be verified. Exercise synthetic launch vectors and documentation contracts locally. Live host qualification and independent review remain separate.
