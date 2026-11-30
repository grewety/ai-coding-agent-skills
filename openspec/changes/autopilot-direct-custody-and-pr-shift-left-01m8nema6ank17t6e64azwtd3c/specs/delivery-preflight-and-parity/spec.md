## ADDED Requirements

### Requirement: Preflight exposes reviewer settlement and optional local checks
Preflight SHALL report the pinned reviewer cost settlement as `reported` or `retained-upper-bound` and support optional explicitly authorized local SAST or review before PR creation.

#### Scenario: Reviewer cost telemetry
- **WHEN** the pinned reviewer configuration is assessed
- **THEN** preflight reports whether verified native cost can settle the hold or the upper bound must be retained

#### Scenario: Optional local check
- **WHEN** an authorized operator configures a local pre-PR check
- **THEN** the workflow runs it before PR creation, retains its result and does not silently waive a failure

### Requirement: PR watch settles checks and reports review threads read-only
PR watch SHALL read complete check-run pages on gh 2.45 or later and report unresolved review threads without mutating the PR.

#### Scenario: Paginated check runs
- **WHEN** check runs span pages
- **THEN** the readback uses gh-compatible paginated NDJSON and verifies completeness and total count without `--slurp`

#### Scenario: Optional skipped check
- **WHEN** an optional check completes with SKIPPED or NEUTRAL
- **THEN** it settles deterministically while required-check enforcement remains fail-closed

#### Scenario: Unresolved review thread
- **WHEN** GraphQL reports unresolved threads
- **THEN** JSON includes the unresolved count, thread IDs, comment URLs, outdated status and commit OIDs, and settle-all or thread gating pauses

#### Scenario: Incomplete readback
- **WHEN** pagination, required-check status or thread readback cannot be verified
- **THEN** the watch reports unverified and does not declare readiness
