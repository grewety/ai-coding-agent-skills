## MODIFIED Requirements

### Requirement: Async governance decisions

Supervisor SHALL serialize private atomic Decision Card updates, accept only exact active cards and allowed codes, and block new claims and legacy dispatch on any pending card. Optional Hermes supervision requires live qualification and preserves Direct-CLI review.

#### Scenario: An async reply is absent or invalid

- **WHEN** notification fails or a reply is unknown, expired, replayed or mismatched
- **THEN** leave the card pending without approval

#### Scenario: The operator returns a verified reply

- **WHEN** an exact pending card and bound option are proved
- **THEN** record the selection once under existing phase grants
- **AND** enforce requireRemoteBindings on remote replies, cancellation and reuse of resolutions

#### Scenario: An existing tick wave has a pending decision

- **WHEN** considering a frozen member for dispatch
- **THEN** check all pending cards. Only explicit slot scope bound by changeId to another verified member permits this dispatch under otherwise valid authority
- **AND** treat missing scope as wave scope and hold on invalid or uncertain bindings

#### Scenario: Concurrent decisions resolve out of order

- **WHEN** two slots and a wave require input
- **THEN** permit one pending card per distinct slot changeId and one concurrent non-slot card. Reject duplicates on creation and read
- **AND** reserve the sum of maximum reply growth for all pending cards on every update or reject without publication
- **AND** target exact IDs regardless of position. Reject ambiguous implicit selection and retain earlier pending cards after later resolutions
- **AND** enforce latest resolved wave and applicable slot outcomes independently. A later wave proceed for the same change cannot override a slot halt

#### Scenario: Association interrupted

- **WHEN** a slot first enters a hold
- **THEN** persist its deterministic incident ID before card creation. Atomically reuse its exact card even if resolved before retry and reject ambiguous matches
- **AND** keep the ID until verified reconciliation clears the hold. A later incident requires a distinct ID and card

### Requirement: Private patrol

Enrollment and single-pass patrol SHALL be idempotent and preserve trust and grants. Serialize and validate owner-private, link-free records outside Git.

#### Scenario: Patrol

- **WHEN** authorized to launch, enroll or unenroll
- **THEN** validate project, vault, records and optional bus bindings. Persist approved host_sha256 and grant_sha256 in $STATE_ROOT/registry.json. Preview Linux, cron, Windows and Herdr/Orca schedules without launch or installation
- **WHEN** briefs, bus or read-only issue and PR polling signal changes
- **THEN** require trusted admission, custody and live grant before tick. Comments grant no authority
- **AND** pause, expired or exhausted grant or missing evidence blocks launch. Any pending card blocks ordinary patrol
<!-- drop-only: Patrol -->

#### Scenario: Frozen peer recovery

- **WHEN** observing a stall, reserving, launching or taking over with pending cards
- **THEN** restrict isolation to direct tick and interactive recovery for eligible peers in the verified claimed wave. Recheck every card and member at each boundary
- **AND** block on wave, omitted, malformed or foreign scope, unsettled updates, uncertain membership or no eligible peer. Never release a held slot

#### Scenario: Lost supervisor

- **WHEN** reconciling live observations without event replay or journal respawn
- **THEN** preserve live work. Verify host pin, PID, start and containment before signaling overdue work. Require full exit before replacement. Hold on uncertainty or three restarts in 15 minutes
- **AND** retain hc attempt UUID before launch and terminal identity afterward, process group and start evidence for direct and app-server Drivers
- **AND** optional loopback GET /api/v1/state exposes only safe project keys and status. Reject writes and nonlocal binding
