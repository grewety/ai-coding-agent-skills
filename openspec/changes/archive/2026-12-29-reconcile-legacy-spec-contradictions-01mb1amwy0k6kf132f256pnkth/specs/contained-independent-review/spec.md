## MODIFIED Requirements

### Requirement: Qualified review concurrency
Direct-CLI review SHALL default `packetConcurrency` to 1 and accept only integers from 1 through 3.
Every setting above 1 SHALL retain bounded reservations and process isolation. Admission SHALL verify each setting separately against the pinned host, rate limits, containment and reservations.

#### Scenario: Reject unsupported concurrency
- **WHEN** a caller supplies a non-integer or a value outside 1 through 3, including 4 or 5
- **THEN** reject the setting before launch even if qualification evidence is supplied

#### Scenario: Qualify concurrent receipt-only Grok review
- **WHEN** schema-2 receipt-only Grok selects concurrency 2 or 3
- **THEN** require a verified private `native-reviewer-qualification` matching the exact host configuration, runtime and proof level before launch

#### Scenario: Select concurrency
- **WHEN** incremental or paired review selects concurrency 3
- **THEN** also require a verified `review-concurrency-qualification` for the pinned configuration, runtime, containment and rate limits of each reviewer, in reviewer order for paired review
- **AND** reject launch if any required qualification is missing or mismatched

#### Scenario: Admit a lower setting
- **WHEN** a caller reduces concurrency from 3 to 2 or 1
- **THEN** require admission matching the lower setting and reject reuse of qualification evidence for 3
- **AND** reject any `review-concurrency-qualification` record below 3, even when native qualification is required

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging standalone reviewer and orchestration bundle
- **THEN** cap reviewer at 60 files, each script at 50,000 bytes (warn at 46,000) and distributed reviewer `SKILL.md` at 5,500 characters
- **AND** both keep all public CLI entrypoints and byte-identical shared delivery modules
#### Scenario: Check reviewer source headroom
- **WHEN** the candidate gate measures reviewer `SKILL.md`
- **THEN** warn at 5,800 characters and fail above 6,499 characters. Distribution still requires at most 5,500 characters
