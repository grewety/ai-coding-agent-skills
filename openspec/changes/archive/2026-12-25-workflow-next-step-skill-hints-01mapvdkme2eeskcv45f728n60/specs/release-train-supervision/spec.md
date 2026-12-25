## MODIFIED Requirements

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit wave-train with optional project/bounded overrides. Plain invocation: manual single-decision, no train grant
#### Scenario: Explicit defaults
- WHEN adopted `wave-train [<project>]` via `/release-train-supervisor` or `$release-train-supervisor`
- THEN default ≤3 waves/6 wall hours/operational auto-promotion/wave-train.pause in verified private records root; allow valid overrides; verify bounded revocable grant/separate phase grant pre-dispatch
#### Scenario: Plain resume
- WHEN invoked without arguments
- THEN manual resume/Decision Card; no train grant
#### Scenario: Explicit overrides
- WHEN valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply project bounds; honor explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN bad values (e.g. auto-promote=flase), duplicate/conflicting flags or unknown keys
- THEN reject pre-dispatch

## ADDED Requirements

### Requirement: Read-only Supervisor orientation
The Supervisor SHALL accept literal `next [<project>]` for read-only inspection. It SHALL never claim leases, change files or lanes, dispatch Drivers or continue automatically on this route.

#### Scenario: Inspect live work
- WHEN next selects a valid project or all projects by omission
- THEN the Supervisor consults hot.md, Now, Next, Later, Parked, reconciliation and readiness planning and reports the active change, ready selection, candidate or exact blocker with one or two justified skill suggestions

#### Scenario: Malformed request
- WHEN next includes an invalid project, override or extra token
- THEN validation fails with usage before any action
