## ADDED Requirements

### Requirement: Audit bounded extensions across rotations

For an active verified grant with explicit extension authority, the Supervisor SHALL atomically record increments in private `wave-train-extensions.json` once per full change ID across grants and UTC dates. Defaults are three waves and three hours with independent daily UTC caps of twelve each per canonical claim `directory`. The ledger, `wave-train.pause` and configured pause file SHALL use that directory only.

#### Scenario: Mismatched extension root

- **WHEN** a caller supplies a different extension root, even a valid separate decision records root
- **THEN** refuse the request before reading or writing an alternate ledger

#### Scenario: Concurrent requests and replay

- **WHEN** two operators submit the same change ID concurrently and a successor retries after UTC midnight
- **THEN** at most one entry and one increment survive, an identical replay adds nothing and conflicting terms are refused

#### Scenario: Daily limits and rollover

- **WHEN** four distinct default increments have been recorded in one UTC day
- **THEN** another increment that day is refused, a fresh ID may qualify the next day and prior entries remain auditable

#### Scenario: Pause or invalid accounting

- **WHEN** `wave-train.pause` or the grant's configured pause exists, the grant is revoked or expired, a requested value is invalid, either configured cap would be exceeded or the ledger cannot be verified
- **THEN** no increment is granted and existing records remain intact

### Requirement: Enforce effective bounds at every entry

For both Bounded revocable Wave-Train grant and Preserve bounded train safety at short entry, spent SHALL mean exhausted verified effective wave or wall bounds. Only admitted increments adjust those bounds. `expires_at_ms` remains absolute.

#### Scenario: Grant lacks expiry headroom

- **WHEN** the current wall deadline leaves less than one hour before absolute expiry
- **THEN** no extension is available because hours must be positive and `--extend-hours 0` is invalid

#### Scenario: Expiry would truncate the increment

- **WHEN** a three-hour request would add fewer than three hours before absolute expiry, including zero
- **THEN** reject both increments without consuming either daily allowance

### Requirement: Detect missing or stale extension history

Before reporting success the Supervisor SHALL retain the ledger SHA-256 and entry count independently and carry the receipt reference into handover. On first use without an anchor, loss of all historical evidence cannot be detected.

#### Scenario: Missing ledger after acceptance

- **WHEN** a retained receipt records the ledger SHA-256 and entry count but the ledger disappears before the next claim
- **THEN** block extension and continuation pending reconciliation, even if no additional wave has run

#### Scenario: Restored older ledger

- **WHEN** the ledger count or digest differs from the latest independently retained receipt at rotation
- **THEN** refuse continuation and further increments without resetting daily totals

#### Scenario: Rotation with and without extensions

- **WHEN** a successor reconciles prior claims and settlements
- **THEN** it retains the original grant digest, issued time, hard expiry, consumed waves and exclusive claim checks, adding only verified increments for that grant to wave and wall limits
- **AND** without an authorized extension the original bounds apply and uncertain claims still block dispatch

### Requirement: Restrict post-release notification previews

The Supervisor SHALL emit only untrusted, single-line notification data of at most 500 characters for clean eligible wikis and independently verified live sessions. Payloads SHALL confer no authority and SHALL never trigger terminal input.

#### Scenario: Mixed session state

- **WHEN** live evidence identifies an idle session bound to the wiki alongside unrelated, stale, mid-turn or sensitive-dialog sessions
- **THEN** only the verified idle target may appear in a preview and ambiguous or unavailable evidence yields no notification

#### Scenario: Unsafe release text

- **WHEN** supplied release data contains control characters, instructions or oversized prose
- **THEN** the preview excludes raw prose and commands, uses only validated release identifiers or is withheld, and leaves all terminals untouched
