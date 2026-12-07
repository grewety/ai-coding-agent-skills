## ADDED Requirements

### Requirement: Protected brief claim leases

The wiki SHALL store claim events on the canonical wiki remote's `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`. Highest `(epoch, seq)` wins. Records, authors and committers use public identity.

#### Scenario: Verify protection
- **WHEN** preparing a claim write or checking protection online
- **THEN** verify `protected: true` and use the GitHub rulesets API via `gh api` to require `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion` and `non_fast_forward`, no required checks or PRs, `bypass_actors: []` and `current_user_can_bypass: never`
- **AND** return `pending-unverifiable` for non-GitHub remotes or incomplete evidence

#### Scenario: An append competes for the ledger tip
- **WHEN** acquire, renew, steal, revoke, release or GC loses the server's append CAS
- **THEN** retry within a bound with jitter only if the change path is unchanged, and report `claim-lost` for same-change contention
- **AND** preserve every record, including terminal events

#### Scenario: A holder resumes after a lost acknowledgment
- **WHEN** a holder replays its private Git common-directory checkpoint and exact nonce and epoch
- **THEN** adopt an uncertain push only when the observed tip equals the pending target OID
- **AND** audit intervening commits on the change path, reporting a foreign append, rewrite or disappeared held record as `claim-lost`

#### Scenario: A lease is observed or renewed
- **WHEN** validating a record or renewing a renewable state against unchanged custody
- **THEN** enforce schema, ordered timestamps and versioned policy TTLs of 2h for working or publication and up to 24h when blocked
- **AND** use an independent remote clock with 15min skew tolerance and require an explicit override when that clock is unavailable
- **AND** the Supervisor checks on a timer at least every 30min and treats a failed renewal as at risk until expiry

#### Scenario: A claim needs recovery
- **WHEN** a claim expires in Now, expires after an unpublished shipment, is revoked, or terminates in Now with pushed work or an open PR
- **THEN** require an operator card bound to the observed OID, successor, branch and PR evidence
- **AND** log the event and recover from pushed state, reusing open PRs and rebuilding local evidence
- **AND** allow automatic replacement only for expired Parked, Later or Next leases with no work in flight, with a log note

### Requirement: Roster-backed custody and publication

The wiki SHALL verify handles against the roster and brief owner on the canonical default branch. The Supervisor renews for the holder. A Driver has no claim authority.

#### Scenario: Ownership or lane changes
- **WHEN** a brief is created, moved in any direction, shipped, or has its owner changed
- **THEN** validate new owners against the roster, close direct creation in Next and Now, and gate moves and shipment on live matching custody and existing local CAS
- **AND** exempt shipped and all unowned Later briefs from owner validation, requiring operator-confirmed bootstrap before leaving Later
- **AND** have `wiki-check`, including via pre-commit, compare staged and working owner edits with `git show <shared-ref>:<path>` and require verified matching custody or a bound operator card

#### Scenario: Dependencies and publication change
- **WHEN** evaluating claim admission, promotion, shipment or dependent dispatch
- **THEN** traverse dependencies transitively and require a valid shipped brief on shared main, verified merged declared PRs or explicit verified absence, and shipped commit reachability on the target default branch
- **AND** report missing, duplicate, cyclic or unverifiable evidence as pending, and verified regression as `dependency-blocked` while allowing renewal and release
- **AND** retain `publication-pending` custody until publication is verified, and refuse new claims for published work

#### Scenario: An authorized publication is imminent
- **WHEN** a wiki push, product push or PR merge is imminent
- **THEN** recheck custody and dependencies online immediately and refuse lost or unverifiable custody

### Requirement: Claim observations and refusals

The wiki SHALL expose `brief-claim` and use a canonical-remote single-branch mirror with explicit coverage and observation time. Online paths SHALL use a separate network-enabled runner.

#### Scenario: Read commands inspect custody
- **WHEN** reconcile, doctor, overlap-check, recap or wave-plan runs
- **THEN** read mirrors by default and refresh only on online opt-in, with 15min freshness for ledger and target publication evidence
- **AND** distinguish fresh absence from incomplete evidence, report foreign path appends on reconciliation, mark stale recaps, and exclude live foreign claims and report expired claims in wave planning

#### Scenario: A command refuses
- **WHEN** ordered admission or CAS-loss readback refuses the requested operation
- **THEN** return `already-published` 1 before claim admission on verified published work, or the applicable custody code `claimed` 2, `foreign-claim` 3, `owner-mismatch` 4, `pending-unverifiable` 5, `dependency-blocked` 6, `ttl-invalid` 7, `cas-conflict` 8, `claim-lost` 9 or `needs-operator-card` 10
- **AND** leave briefs, commits and ledger unchanged

## MODIFIED Requirements

### Requirement: Read-only wave recommendations

The wiki runtime SHALL provide a deterministic `wave-plan` command with project, maximum driver count, JSON, prompt and help options. It SHALL analyze open next briefs, dependencies and pairwise overlap checks, and project parallel companions, and report promotable wiki later observations separately. It SHALL propose maximal safe disjoint waves bounded by the driver limit, with stable priority ordering and explicit blockers. It SHALL leave briefs, issues and authoritative Git state unchanged.

#### Scenario: Safe parallel wave

- **WHEN** eligible next briefs have complete metadata, satisfied dependencies and every selected pair passes overlap-check
- **THEN** the command recommends a deterministic maximal wave within the driver limit and identifies the separate wiki observation track

#### Scenario: Unsafe or incomplete inputs

- **WHEN** at least one brief is eligible and no pair is safely disjoint or scope or dependency metadata is incomplete
- **THEN** option 1 recommends the highest-priority eligible sequential brief and reports the exact overlap or missing field without guessing

#### Scenario: No eligible brief

- **WHEN** the next lane is empty or every next brief is blocked
- **THEN** the command returns an empty recommendation and the reason no brief is eligible

#### Scenario: Unmet dependency

- **WHEN** a brief has an unmet dependency or a dependency relationship with another proposed Driver
- **THEN** the command does not recommend their concurrent launch and explains the blocker

#### Scenario: Read-only operation

- **WHEN** any supported output or help mode runs, including an error
- **THEN** briefs, issues and authoritative Git state remain unchanged, and private mirrors and caches may refresh only with explicit online opt-in
