---
metadata_version: 1
artifact: design
change: xdg-records-standalone-config-and-ttl-01m8hz8x0zx2x4a0e427gpshs4
---
# Design

Resolve the three project roots consistently in existing modules shared or mirrored by both packages; keep any mirrored custody logic synchronized. Resolve overrides before defaults, validate canonical boundaries and retain explicit pinned paths. Config is durable and separate from records; explicit host-config overrides may select legacy paths with a warning. Avoid creating a 51st review-package file.

Keep compact sealed evidence in per-change state. Put disposable detached checkouts and dependencies under cache, confirm evidence sealing before retiring scratch, and use same-filesystem quarantine for obsolete files. Move untracked contents out before clean Git worktree removal. Preserve failure evidence and stop on uncertain custody or cross-device moves. Do not remove active worktrees or silently discard data.

Pruning is a distinct local operation with dry-run, a default seven-day threshold, verified shipped timestamps for change records and conservative Git activity checks. Quarantine entries use their verified age and change identity; ambiguous, active, unshipped, symlinked or unverified entries remain untouched. Config and legacy data are excluded. Test native-platform-dependent behavior through deterministic platform fixtures; claim native qualification only with actual host evidence.

On POSIX enforce private permissions. On Windows check profile containment and explicitly pinned exceptions, long-path configuration before creating worktrees, and bounded retries only for transient rename errors. Keep existing containment and sealed evidence protocols intact. Bump delivery 1.19.0 to 1.20.0 and review 0.33.0 to 0.34.0, bump their affected marketplace bundles, and update all affected pins and operator instructions. Scope expansion or weakened safeguards stops execution.
