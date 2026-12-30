## MODIFIED Requirements

### Requirement: Private patrol

Enrollment and single-pass patrol SHALL be idempotent and preserve trust and grants. Serialize and validate owner-private, link-free records outside Git.

#### Scenario: Patrol

- **WHEN** authorized to launch, enroll or unenroll
- **THEN** validate project, vault, records and optional bus bindings and persist approved host_sha256 and grant_sha256 in $STATE_ROOT/registry.json. Preview Linux, cron, Windows and Herdr/Orca schedules without launch or installation
- **WHEN** briefs, bus or read-only issue and PR polling signal changes
- **THEN** require trusted admission, custody and live grant before tick. Comments grant no authority
- **AND** pause, expired or exhausted grant, missing evidence or any pending card blocks launch. Only direct tick in a claimed wave may isolate slot cards

#### Scenario: Lost supervisor
- **WHEN** reconciling live observations without event replay or journal respawn
- **THEN** preserve live work. Verify host pin, PID, start and containment before signaling overdue work. Require full exit before replacement. Hold on uncertainty or three restarts in 15 minutes
- **AND** retain hc attempt UUID before launch and terminal identity afterward, process group and start evidence for direct and app-server Drivers
- **AND** optional loopback GET /api/v1/state exposes only safe project keys and status. Reject writes and nonlocal binding

### Requirement: Pipeline configuration

Private pipeline edits SHALL require deterministic compilation, preview, explicit atomic apply and snapshot rollback. Reject ambiguity and unsupported requests.

#### Scenario: Pipeline

- **WHEN** adding, removing or reordering steps
- **THEN** validate graph, adapters, roles, read-only constraints, effort, model, timeouts and invariants. Show both graphs, exact diff and authority delta
- **AND** reject lost gates, roles, rejection cancellation or safeguards. Require explicit confirmation for broader remote writes, deploy or spend without granting authority or relaxing approvals
- **AND** explain missing schema and authority for post-ship deploy or stages beyond the fixed seven. Produce no patch or write
- **AND** refuse apply or rollback during runner.lock, tick lock or unclosed wave. Revocation remains immediate without cancellation
- **AND** rollback requires preview, explicit request, snapshot and authority delta revalidation and concurrency checks. Leave pipeline.json intact on failure

### Requirement: Govern frozen parallel tick dispatch

Tick SHALL observe and reap even under holds. Before each mutation or dispatch recheck both pauses, grant identity, expiry, wave and wall limits, phase authority and decisions.

#### Scenario: Exclusive engine per grant
- **WHEN** admitting or dispatching under shared claim exclusion
- **THEN** allow only one engine. Block on active legacy state.json, runner.lock, unresolved change or grant claims or uncertain custody
- **AND** require full exit plus verified finish or explicit authorized abandonment. Preserve settlements and costs. Reject legacy starts and resumes after cutover

#### Scenario: Governance changes mid-tick
- **WHEN** a card targets one slot
- **THEN** allow only eligible peers in the claimed wave
- **AND** hold all for wave or omitted scope, invalid governance, pause or expiry

#### Scenario: Interrupted admission
- **WHEN** admitting disjoint briefs
- **THEN** verify all earlier grant closeouts or resume the open wave or hold
- **AND** freeze grant_id, wave_ordinal, ordered members and started_at in waves/<wave_id>.json before now/ moves
- **AND** count each file once against max_waves, resume without backfill and serialize wiki writes

#### Scenario: Competing work
- **WHEN** reserving or dispatching
- **THEN** enforce portfolio max_drivers and exclude case-normalized path overlaps with peers and active or recovering slots on the same origin
- **AND** verify actual Git diff against scope_paths before review. Hold on ambiguity or escape

### Requirement: Serialized repository integration

Refinery SHALL hold one private claim per canonical repository through clean rebase with approved companions, exact-head gates, merge proof and green main CI. Claimant or authorized operator may abandon with logged reason.

#### Scenario: A candidate tries to advance
- **WHEN** another owns the claim or evidence is invalid or missing
- **THEN** retain custody and block advancement and normal release

#### Scenario: Queue front
- **WHEN** refreshing PR identity, head, base, checks, reviews, threads and governance under lock
- **THEN** require CLEAN, green required checks, satisfied reviews, zero unresolved threads and PR head matching worktree HEAD, gates and independent APPROVE for frozen plan and actual scope. Merge with --match-head-commit <sha>
- **AND** for BEHIND reserve one authorized rebase durably before acting. Recheck gates, independent review and all evidence afterward. Hold on conflict, drift or repeated lag

#### Scenario: External ownership
- **WHEN** merge_authority is external
- **THEN** verify clean upstream handoff, exact cross-fork PR and contributed/ move before retiring timers. Never merge or ship

## REMOVED Requirements

### Requirement: Custody-safe recovery

**Reason**: Journal respawn competes with tick custody.
**Migration**: Drain or explicitly abandon legacy work. Use private patrol and fenced tick reaping.

## ADDED Requirements

### Requirement: Settle and close each frozen wave once

Tick SHALL verify settlement and closeout by wave_id before another claim.

#### Scenario: Terminal membership
- **WHEN** settling frozen members
- **THEN** require merged PR state and merge commit for shipped including squash, never ancestry alone, verified handoff for contributed-external or explicit operator decision for parked

#### Scenario: Lost closeout acknowledgement
- **WHEN** all members settle
- **THEN** verify archive and brief-ship for shipped members, mandatory wave-recap Q1 through Q7 with hosted CI timings, pitfalls audit and friction-key deduplicated inbox relay
- **AND** skip verified outputs, resume only proven missing authorized work and hold on conflicting or incomplete evidence
