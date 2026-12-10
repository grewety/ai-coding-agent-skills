---
metadata_version: 1
artifact: proposal
change: terminal-adapter-descendant-quiescence-audit-and-win-portability-01m9fypbcr6chghfb5aperesm4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/355
---

## Why

The terminal adapter must verify that the original worker tree has settled
before publishing or admitting an attempt handoff. Issue #355 calls for a
fresh audit of that boundary and executable evidence for the Linux and
unsupported-host paths.

## What Changes

- Audit terminal launch, supervision, exception cleanup, publication, and
  readback at the integrated baseline.
- Apply bounded descendant cleanup when Linux supervision raises after starting
  a worker. Propagate the original supervision failure after successful cleanup.
- Exercise rejected settlement, unsupported hosts, and failed diagnostic
  handoffs with deterministic fixtures. Exercise native descendant settlement
  on Linux.

## Capabilities

The phase brief declares `scope_specs: none`. This repair preserves the existing
quiescence and handoff requirements. Native OpenSpec records this scope with
`skip_specs: true`.

## Impact

The affected package is Autonomous Implementation Review 0.38.9 in the
Autonomous Orchestration 1.28.9 bundle. The local phase covers the audit,
regressions, package pins, five verification gates, one commit, and the private
Driver handover. The Supervisor owns subsequent review and delivery decisions.
