## MODIFIED Requirements

### Requirement: Async governance decisions
Supervisor SHALL keep pending Decision Cards private/atomic, need exact active card/allowed code & bar new wave claims and legacy dispatch while any card is pending. Optional Hermes supervision needs live qualification & preserves Direct-CLI review
#### Scenario: An async reply is absent or invalid
- WHEN notification failure or unknown/expired/replayed/mismatched reply
- THEN no bridge approval; card stays pending
#### Scenario: The operator returns a verified reply
- WHEN exact pending card & bound option proved
- THEN record selection once; existing phase grants govern

#### Scenario: An existing tick wave has a pending decision
- **WHEN** considering a frozen member for dispatch
- **THEN** check all pending cards. Only explicit slot scope bound to another verified member by changeId permits this dispatch under otherwise valid authority
- **AND** treat absent scope as wave scope and hold on invalid or uncertain bindings

### Requirement: Private patrol

The Supervisor SHALL support private enrollment and idempotent single-pass patrol without expanding grants or trust. Records SHALL be owner-private, symlink-free, outside Git, validated and serialized.

#### Scenario: Patrol

- **WHEN** authorized launch, enrollment or unenrollment
- **THEN** update validated project/vault/records/optional bus bindings; persist operator-approved `runner-host.mjs` `host_sha256` and `grant_sha256` in `$STATE_ROOT/registry.json`; offer Linux timer, cron, Windows Task Scheduler and Herdr/Orca templates without installation or launch
- **WHEN** briefs/bus entries or read-only issue/PR polling observes changes requested, behind/failed checks, merger or closure
- **THEN** resume, ship or park after grant, custody and trusted admission checks; comments grant no authority
- **AND** hold without spawning when paused, grant expired/exhausted, a Decision Card is pending, or evidence unavailable
- **AND** keep patrol blocked even for slot-scoped cards. Only direct tick dispatch within an already claimed wave may apply the slot exception

## ADDED Requirements

### Requirement: Govern frozen parallel tick dispatch

Each tick SHALL separate mandatory observation and reaping from authorized action. The Supervisor SHALL recheck both pause files, grant identity, expiry, wave and wall bounds, phase authority and pending decisions immediately before each action mutation or dispatch.

#### Scenario: Exclusive engine per grant
- **WHEN** tick and legacy start or resume compete under shared claim exclusion
- **THEN** hold tick admission and dispatch on any legacy claim, state or settlement for the grant
- **AND** hold legacy start and resume on any waves/<wave_id>.json for that grant. Only one engine may establish first custody

#### Scenario: Governance changes mid-tick
- **WHEN** a pending card names one slot with slot scope
- **THEN** block that slot and allow only independently eligible peers in the already claimed wave
- **AND** block the whole wave for wave or omitted scope, invalid governance, pause or expired authority without disabling reaping

#### Scenario: Interrupted admission
- **WHEN** admitting one or more eligible disjoint briefs
- **THEN** require verified terminal closeout evidence for every earlier wave of that grant before publishing a new ordinal. Resume the unclosed wave or hold until Phase 3 closeout evidence exists
- **AND** freeze grant_id, wave_ordinal, ordered members and started_at in `waves/<wave_id>.json` before any move to now/
- **AND** count each grant wave file once against max_waves, resume partial moves from that same list without backfill and serialize shared wiki checkout writes

#### Scenario: Competing work
- **WHEN** reserving or dispatching a member
- **THEN** enforce portfolio-wide max_drivers and reject case-normalized path overlap with peers and all active or recovering slots on the same origin
- **AND** verify the actual Git diff against scope_paths before review and hold on ambiguity or escape
