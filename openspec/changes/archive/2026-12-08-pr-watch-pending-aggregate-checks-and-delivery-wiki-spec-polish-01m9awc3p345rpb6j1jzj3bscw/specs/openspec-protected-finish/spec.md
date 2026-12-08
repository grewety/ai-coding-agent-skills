## MODIFIED Requirements

### Requirement: Settle all active pull request checks
When invoked with `--settle-all`, the bounded read-only finish watcher SHALL observe the exact PR head until every active check, including `Aikido Security: Deep Review` and all required checks, settles, and SHALL report merge state, check outcomes and unresolved review threads. Without `--settle-all`, it SHALL preserve existing required-check completion behavior.

#### Scenario: Default invocation with pending optional check
- **WHEN** the invocation omits `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher returns settled based on the required checks without waiting for that optional check

#### Scenario: Settle all with the same pending optional check
- **WHEN** the invocation includes `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher waits within its finite deadline until all active checks including that optional check reach `COMPLETED`, and reports their outcomes and thread observations without granting merge authority

#### Scenario: A required aggregate check has yet to appear
- **WHEN** the invocation includes `--settle-all`, a required check has zero matches, and an observed exact-head check is pending
- **THEN** the watcher continues polling within its original deadline and evaluates the required check once it appears
- **AND** if all observed checks settle while the required check is still absent, the watcher returns `unverified`

#### Scenario: Multiple matches for a required check
- **WHEN** the invocation includes `--settle-all` and a required name has multiple matches
- **THEN** the watcher returns `unverified` immediately, including while other checks are pending

#### Scenario: Evidence is insufficient
- **WHEN** the head changes, check identity or inventory is ambiguous, observation fails or the deadline expires
- **THEN** the watcher stops with the corresponding non-success state and does not infer a passed check
