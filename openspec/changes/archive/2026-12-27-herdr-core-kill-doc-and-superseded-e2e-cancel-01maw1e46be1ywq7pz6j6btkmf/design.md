---
metadata_version: 1
artifact: design
change: herdr-core-kill-doc-and-superseded-e2e-cancel-01maw1e46be1ywq7pz6j6btkmf
---

## Context

The Herdr guide already distinguishes live and exited processes. Dispatch collects completed gate failures for a single fix turn but leaves a parallel host E2E run unresolved when review rejects its revision. The current supervision spec occupies 44,508 of 45,000 bytes. OpenSpec accepts this documentation change without a delta.

## Goals / Non-Goals

Clarify two separate decisions in the existing references. Preserve Core behavior, other adapters, Supervisor rotation, independent review and required E2E coverage. Leave wiki sync, delivery-wiki-cli, current specs and sibling-owned tests untouched.

## Decisions

### Execution mode

The Supervisor selected **Task-Guided** execution through `tasks.md` once the Operator approves the plan and grants bounded execution. Keep `skip_specs: true`. The native delta check in `delivery-control.mjs` belongs to Goal-First identity verification and does not apply to this checklist.

### Retire only a finished Driver

Keep the session available during review, E2E and fixes. After integration on main, push verification and worktree deletion, recheck the separate grant, owner, space and exact terminal address. For a live process use `hc kill <addr>`, confirm exit and use `hc rm <addr>` for removal. Skip kill for an exited process. Verify absence and report uncertain identity or failed cleanup. Explain explicitly that `hc stop` does not exist. Cross-check the other Supervisor references and hold for scope review if an out-of-scope correction is needed.

### Cancel only superseded verification

In dispatch and CLI efficiency, require an authoritative independent `REQUEST_CHANGES` for the same change, review ID and exact candidate revision. Recheck the authorized host job handle, owner, revision and running state immediately before cancellation. Cancel that task only and confirm termination before dispatching or awaiting a fix turn. Preserve the Driver and unrelated jobs. If the run already finished, retain its diagnostics for the existing findings bundle. Hold and report ambiguous identity, missing authority or uncertain cancellation.

Record the superseded run separately from passing evidence. Carry available E2E and WCAG failures into the authorized fix turn with review findings. Run fresh E2E only on the updated candidate with sufficient authority. Require both gate tiers and independent review on that revision before advancement.

### Verify published guidance

`tests/documentation.test.mjs:33` currently checks the literal `hc kill <t> && hc rm <t>` from `herdr.md:332`. Replace that assertion alongside the reference edit. Verify that the retirement section orders `hc kill <addr>`, confirmation of exit and `hc rm <addr>` for the same terminal.

In the shared companion `tests/release-notes.test.mjs`, update the current Supervisor and bundle expectations at lines 45–46. Preserve the historical #1094 assertion at line 28 and reconcile sibling edits on rebase.

Add lightweight assertions in `tests/documentation.test.mjs` for command order, the explicit negative warning and both playbooks' identity, timing and rerun rules. Search skills, docs and tests for every literal `hc stop` occurrence and allow only the warning and its regression coverage. Check that removing either rule fails its assertion without invoking live tools.

Bump Supervisor 1.31.8 to 1.31.9 and delivery-operations 1.49.13 to 1.49.14 against this base. Synchronize affected pins, changelog, guides and packaging tests. Preserve sibling changes when reconciling shared files and rerun gates against the reconciled candidate.

## Risks / Trade-offs

A stale handle could target another job. Require fresh readback and stop on drift. A canceled run can omit late diagnostics, so never reuse its result.
