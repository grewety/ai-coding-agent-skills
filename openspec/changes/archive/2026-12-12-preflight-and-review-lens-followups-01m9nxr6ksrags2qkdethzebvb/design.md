---
metadata_version: 1
artifact: design
change: preflight-and-review-lens-followups-01m9nxr6ksrags2qkdethzebvb
---

## Context

The Delivery ceiling is 30,154 UTF-8 bytes. The existing upper bound allows unused space after a reduction. Legacy packet review retains a sealed status and only some transports already emit launch.json.

## Decisions

Fail on unused space and tell the author the exact new ceiling. Keep the default byte and reviewer character checks independent.

Record lenses-v1 on new Hermes and Pi approach launches. Use the independently pinned status to select the evidence format during replay. Preserve the earlier file inventory and serialization when the marker is absent. Direct-CLI already checks each invocation, including fallback. Exercise it with offline fixtures.

## Risks

Changing prompt bytes would invalidate earlier invocation digests. Leave prompt generation untouched and document static AgY requalification. Only charter drift or ambiguity that prevents implementation can block under the lenses. The Supervisor owns independent review and publication.
