## ADDED Requirements

### Requirement: Qualified agy exclusive implementer
The exclusive worker runtime SHALL support an explicitly selected agy implementer only when the exact runtime and role have independently satisfied qualification, and SHALL preserve the existing Codex implementer and its bindings. An omitted implementer selector SHALL default to codex. Synthetic evidence alone SHALL NOT qualify a live host.

#### Scenario: Existing assignment omits the implementer selector
- **WHEN** an otherwise valid existing assignment omits the implementer selector
- **THEN** the runtime selects codex and preserves its existing binding

#### Scenario: Qualified isolated route
- **WHEN** an independently qualified agy route is selected with a valid exclusive assignment
- **THEN** the runtime binds the exact workspace, executable, effective settings and isolated session to the original attempt and enforces the existing containment and claim controls

#### Scenario: Missing qualification
- **WHEN** agy qualification, workspace identity or required containment cannot be verified
- **THEN** the runtime reports the exact blocker and refuses product dispatch

### Requirement: Exclusive output and settlement custody
The runtime SHALL admit agy outputs only after original process-tree settlement and exact-path allowlist verification, and SHALL preserve Driver-only Git and task writes and exclusive worktree claims. Parallel fan-out is not enabled by this change.

#### Scenario: Out-of-scope output
- **WHEN** a settled agy attempt changes a path outside its exact allowlist
- **THEN** the output is rejected and no candidate is admitted

#### Scenario: Unsettled descendant
- **WHEN** the original process tree cannot be proven settled
- **THEN** gates and review do not capture its output and the claim and slot are not released

#### Scenario: Overlapping concurrent assignments
- **WHEN** concurrent workers would have overlapping allowlists or contend for the exclusive worktree
- **THEN** the runtime refuses their concurrent admission
