---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-upgrade-and-check-fixes-01map37xzprrvr9w7vx39pv3ym
---

## Context

The staged Git ERE and JavaScript scan share one pattern. The lane directory and status distinguish a pending submission from retained history.

## Decisions

Use a portable endpoint delimiter and retain the narrow loopback exemption. Validate active submissions against the declared upstream and keep parked history out of live PR selection. Direct misplaced active briefs to manual migration.

Run packaged checks against the current vault during ordinary and replacement previews. Never load vault scripts as trusted code. Report possible regressions honestly when the previous checker cannot be verified. Keep diagnostics advisory and omit note content.

## Risks and rollback

Local scans add latency and may include existing findings. Recheck strict mode before and after replacement. Cancel on uncertainty and retain the existing runtime.
