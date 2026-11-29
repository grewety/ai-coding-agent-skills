## ADDED Requirements

### Requirement: Isolated parallel gate capture
The delivery runtime SHALL capture a complete declared gate bundle for one exact revision with independent gates running concurrently in isolated snapshots and seal their individual results and provenance.

#### Scenario: Capture independent gates
- **WHEN** the authorized gate bundle includes tests, build, strict OpenSpec validation, issue-required metadata validation and the configured Hermes v16 scan
- **THEN** each gate runs against the same exact revision in an isolated snapshot and the sealed bundle binds commands, revision, outputs and exit statuses
- **AND** acceptance requires every required gate to pass and isolation and snapshot integrity to be verified

#### Scenario: Incomplete or unsafe capture
- **WHEN** a gate fails, is omitted, interferes with another gate, cannot be bound to the revision, or its isolation cannot be proved
- **THEN** the bundle cannot pass and the workflow retains the failure and uses the complete sequential fallback when eligible

### Requirement: Verified checkbox-only gate inheritance
The delivery runtime SHALL permit a narrow fast path for a direct task-completion child only with a verified passing full-gate parent and a proof that the sole change is authorized native task checkbox completion.

#### Scenario: Proven task-only child
- **WHEN** the exact direct parent has a verified passing full gate bundle and task completion proves the child's sole diff is eligible checkboxes in tasks.md
- **THEN** run strict OpenSpec validation, issue-required metadata validation and task-completion proof on the exact child, retaining the parent bundle and both revision identities
- **AND** the fast path does not claim that skipped gates ran on the child

#### Scenario: Any unproved edge
- **WHEN** the child includes a code, mode, other file or ineligible task change, or the parent evidence or proof is missing or stale
- **THEN** refuse inheritance and require a full exact-child gate bundle

### Requirement: Measured test-suite performance
The project SHALL preserve its complete test inventory and baseline assertions while measuring test performance on comparable baseline and candidate runners.

#### Scenario: Performance acceptance
- **WHEN** the full test suite is profiled and optimized
- **THEN** retain the five slowest file timings and exact baseline and candidate full-suite timings on a comparable runner
- **AND** require all baseline assertions to pass and at least 40 percent lower full-suite wall time before claiming the target

### Requirement: Bounded driver commands
The delivery runtime SHALL provide deterministic gate-capture, PR-watch and finish-preflight commands with explicit inputs, bounded operation and machine-readable results.

#### Scenario: Observe a PR
- **WHEN** an authorized operator watches a specified PR and exact head
- **THEN** polling observes a finite deadline and reports changed head, failure, completion or timeout without granting publication, merge or retry authority

#### Scenario: Preflight and capture
- **WHEN** a driver requests finish preflight or gate capture
- **THEN** the command validates identity and held authority, reports missing evidence, and does not bypass existing protected finish admission
