## ADDED Requirements

### Requirement: Settle all active pull request checks
When invoked with `--settle-all`, the bounded read-only finish watcher SHALL observe the exact PR head until every active check, including `Aikido Security: Deep Review` and all required checks, settles, and SHALL report merge state, check outcomes and unresolved review threads. Without `--settle-all`, it SHALL preserve existing required-check completion behavior.

#### Scenario: Default invocation with pending optional check
- **WHEN** the invocation omits `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher returns settled based on the required checks without waiting for that optional check

#### Scenario: Settle all with the same pending optional check
- **WHEN** the invocation includes `--settle-all`, required checks are complete, and the optional `Aikido Security: Deep Review` check remains pending
- **THEN** the watcher waits within its finite deadline until all active checks including that optional check reach `COMPLETED`, and reports their outcomes and thread observations without granting merge authority

#### Scenario: Evidence is insufficient
- **WHEN** the head changes, check identity or inventory is ambiguous, observation fails or the deadline expires
- **THEN** the watcher stops with the corresponding non-success state and does not infer a passed check

### Requirement: Stamp newly promoted spec identity
Authorized promotion tooling SHALL add valid identity frontmatter to newly promoted current capability specs lacking it before metadata validation.

#### Scenario: New current spec
- **WHEN** a new capability spec is promoted without a header
- **THEN** it receives `metadata_version: 1`, `artifact: spec`, and its exact path-derived `capability` before validation

#### Scenario: Existing invalid identity
- **WHEN** existing frontmatter is malformed or conflicts with the capability path
- **THEN** the tooling fails closed without replacing it or weakening promotion and archive custody checks
