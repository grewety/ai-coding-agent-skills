## ADDED Requirements

### Requirement: Private patrol

The Supervisor SHALL support private enrollment and idempotent single-pass patrol without expanding grants or trust. Records SHALL be owner-private, symlink-free, outside Git, validated and serialized.

#### Scenario: Patrol

- **WHEN** authorized launch, enrollment or unenrollment
- **THEN** update validated project/vault/records/optional bus bindings; persist operator-approved `runner-host.mjs` `host_sha256` and `grant_sha256` in `$STATE_ROOT/registry.json`; offer Linux timer, cron, Windows Task Scheduler and Herdr/Orca templates without installation or launch
- **WHEN** briefs/bus entries or read-only issue/PR polling observes changes requested, behind/failed checks, merger or closure
- **THEN** resume, ship or park after grant, custody and trusted admission checks; comments grant no authority
- **AND** hold without spawning when paused, grant expired/exhausted, a Decision Card is pending, or evidence unavailable

### Requirement: Custody-safe recovery

The runner SHALL persist heartbeat, identity, stage, stall timeout and Driver custody. Recovery SHALL be serialized, bounded and fail closed. The watchdog SHALL optionally expose sanitized read-only loopback HTTP status. Persist `hc` attempt UUID before launch and terminal ID/address after; persist PID, process group and start identity at `codex-direct` spawn or from `codex-app-server` host. Hold without verifiable custody.

#### Scenario: Recovery

- **WHEN** runner PID and start identity are verified live and progress advances or a Driver/CI step is within its effective timeout
- **THEN** do not treat work as abandoned
- **WHEN** a runner exits or is confirmed wedged past its stall timeout with an active checkpoint
- **THEN** verify start identity, terminate a wedged runner if needed, reconcile or terminate its exact orphaned Driver and verify both exited before replacement; live Drivers of exited or wedged runners are orphans; unknown identity or failed verification holds
- **AND** pass stored `host_sha256` and verify `runner-host.mjs` before respawn; hold on mismatch or absence; never recompute approval
- **AND** three restarts in 15 minutes trigger a hold or Decision Card; no restart in that window

- **AND** GET `/api/v1/state` returns safe project keys/status only; reject secrets, paths, non-loopback binding and writes

### Requirement: Pipeline configuration

The Supervisor SHALL provide deterministic private prompt-to-patch configuration with compiler validation, preview, explicit atomic apply and snapshot rollback. Unsupported or ambiguous requests SHALL fail closed.

#### Scenario: Pipeline

- **WHEN** an addition, removal or reorder is requested
- **THEN** validate graph, adapters, roles, read-only constraints, effort, model, timeouts and invariants; show before/after graphs, exact diff and authority delta before apply
- **AND** reject dropped gates/roles, weakened hard invariants or rejection cancellation, and remote write/deploy/spend expansion without explicit confirmation; confirmation grants no authority and approval bindings remain effective
- **AND** post-ship deploy or a stage outside the fixed seven-stage schema returns no patch, leaves `pipeline.json` unchanged and explains that separately approved schema and authority are required

- **AND** apply or rollback with `runner.lock` or an active uncommitted wave checkpoint returns conflict without touching `pipeline.json`; revocation remains immediate without canceling the wave
- **AND** rollback requires preview, explicit request, snapshot and authority delta revalidation, concurrency checks, and atomic restore or unchanged configuration on failure
