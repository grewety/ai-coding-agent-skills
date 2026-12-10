---
metadata_version: 1
artifact: design
change: async-decision-gates-and-hermes-orchestrator-adapter-01m9e49f0ya31y5pyx80fctn3t
---

## Context

The existing Wave-Train claim checks live grant and safety evidence. An
asynchronous operator reply must survive rotation and preserve that boundary.

## Decisions

- Store one private ledger per project under the explicit records root.
  Serialize writers with shared record I/O and atomically publish changes.
  Retain terminal card records to reject replay and advance option letters
  within each change. An expired pending card requires explicit cancellation.
- Compare exact card and option identities. Qualified gateways authenticate the
  operator before forwarding separately bound channel and responder evidence.
  Dispatch sends only the display fields and leaves the decision pending.
- Check pending or untrusted decision state at the Wave-Train claim boundaries.
  Resolution records the selected option and carries no phase authority on its
  own. Recheck the option, candidate and existing grant before acting.
- Keep Hermes in the optional Supervisor role with a dedicated profile, a
  governance override, an offline heartbeat pre-check and private Driver
  handoffs. Preserve qualified Direct-CLI reviewers and isolated Driver memory.

## Verification

Exercise storage, transitions, transports, reply rejections and Wave-Train
claims offline. Run the required scoped tests, strict validators, distribution
build and candidate gate against the Supervisor's pinned base.
