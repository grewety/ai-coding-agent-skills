---
metadata_version: 1
artifact: design
change: macos-native-skill-qualification-01m8fg1yy53ph8jweg2vj8zns5
---
# Design

## Context

The qualification concerns the exact release revision in the proposal and a clean Apple Silicon macOS runner (arm64, macOS 26.7.3). Package installation, discovery, offline execution and live inference are separate claims.

The observed baseline includes Claude Code 2.1.332 at `~/.local/bin/claude`; Node, npm and OpenSpec were absent from the inspected locations. Their provisioning needs a separate operator decision, or dependent checks remain blocked. CLI presence does not establish authentication or execution readiness.

## Goals / Non-Goals

Produce auditable per-check results without touching existing profiles. Live inference and provisioning credentials are excluded from the offline run; an independently authorized later smoke must preserve the same isolation.

## Decisions

Use a private disposable checkout and isolated HOME, XDG and temporary directories; inventory the real home read-only before and after. Verify the checked-out commit and complete package bytes. This avoids confusing an existing installation with the tested release. Record the actual client discovery mechanism and distinguish filesystem discovery from a client loading a skill.

Run the full test suite, build into disposable output, focused Git/worktree and Direct-CLI fixtures, native OpenSpec validation if available, disposable workspace setup and read-only status, and process-creation denial probes. Preserve commands, versions, exit codes and raw output in private records. Report a missing prerequisite or failed containment as blocked, not as a pass; do not install into a real profile to make a check pass.

Inspect reviewer availability and authentication readiness without copying credentials or starting inference. Scope 3 needs pre-existing suitable clean-host credentials and a separate bounded live grant; absent either, record the exact blocker. Retain raw identifying host details only in private records. Move scratch to a private quarantine rather than deleting recursively.

## Risks / Trade-offs

- Missing runtime or client tools may prevent a complete run → retain precise blocked statuses and do not generalize from Linux results.
- A directory listing alone cannot prove all pre-existing bytes are unchanged → use a suitable read-only inventory and report its coverage and limits.
- Native process restrictions may prevent the reviewer from launching → record the denial probe separately from live qualification.
