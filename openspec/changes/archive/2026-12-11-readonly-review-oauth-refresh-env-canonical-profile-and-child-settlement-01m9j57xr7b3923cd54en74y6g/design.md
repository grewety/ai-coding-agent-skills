---
metadata_version: 1
artifact: design
change: readonly-review-oauth-refresh-env-canonical-profile-and-child-settlement-01m9j57xr7b3923cd54en74y6g
---

## Design

Resolve the profile through its nearest existing ancestor when trailing path components are missing. Compare its requested and canonical paths against the checkout and both Git metadata directories before spawning. Pass the canonical profile to Claude with a fixed environment allowlist and discard refresh output.

Apply the ten-second deadline to profile resolution and refresh. Once the child starts, cancellation sends `SIGKILL` and waits for exit, close, or the end of the one-second grace period. A cancelled refresh reports the existing fixed guidance. Injected refresh callbacks remain bounded by the original deadline.

Exercise path aliases, process events and scratch removal arguments in offline fixtures.
