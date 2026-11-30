---
metadata_version: 1
artifact: design
change: orca-environment-support-01m8ggsavrc9d1cwypwche2wfr
---

# Design

## Context

The Supervisor already requires a verified Driver session, exact authority and independently qualified monitoring. Herdr is an example, while Direct-CLI supplies the independent worker route. Orca's CLI offers terminal and orchestration operations, but its runtime, native session and wake-up evidence must be verified separately.

## Goals / Non-Goals

Provide a portable explicit Orca adapter with inspection and admission checks. Preserve all existing authority and reviewer boundaries. Vendor hooks, GUI startup, profile changes and implicit transport selection are outside this design.

## Decisions

- Resolve the CLI once using the documented environment precedence and platform-specific fallback. Reject the Linux screen reader executable. Do not select an adapter from environment hints; an explicit binding avoids accidental Herdr fallback when both are present.
- Bind each operation to the runtime, worktree, terminal, native session, phase and request. Treat stale handles and uncertain launches or sends as potentially active. Rediscover and verify ownership; reconcile the same request ID through supported retry semantics instead of repeating an unbound send. Transport acceptance does not prove native phase acceptance.
- Qualify monitoring separately from terminal idle waits. A wake-up must return to the same Supervisor, be bound, read back and retired or rearmed. Likewise a native approval surface must demonstrate approval and denial in the same session before it can support live actions. Missing qualification permits only read-only inspection. These constraints avoid treating a hook or pane state as authority.
- Retain Direct-CLI as the worker route. Orca same-session worker interaction is not advertised until independently qualified against native identity, process and read-only requirements. Fixtures prove failure behavior but do not qualify a host.
- Record the actual runtime observation in private evidence. A bounded pilot requires the full brief's launch, acceptance, waiting, approval, denial, wake-up, completion and recovery evidence; a stopped runtime or prohibited GUI startup yields a documented unqualified route instead.

## Risks / Trade-offs

- Stale runtime handles or ambiguous sends could duplicate work → require positive identity readback and request-bound reconciliation; stop on uncertainty.
- An idle wait can be mistaken for a monitor or native approval → qualify each independently and preserve native evidence.
- CLI behavior can vary by build → use the installed version-matched guide and treat a host as unqualified until verified.

## Migration Plan

Ship updated standalone packages and synchronized inventory. Existing Herdr and Direct-CLI routes remain available; operators select and qualify any Orca route explicitly. Roll back by selecting an already qualified existing route; no installed profile or vendor hook change is implied.
