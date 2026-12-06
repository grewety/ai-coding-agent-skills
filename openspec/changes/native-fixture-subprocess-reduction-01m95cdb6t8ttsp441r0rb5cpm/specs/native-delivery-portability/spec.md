# Native Delivery Portability Delta

## ADDED Requirements

### Requirement: Equivalent native fixture process reduction

The macOS and Windows fixture suites SHALL reduce repeated child-process launches while preserving behavioral assertions, private home, temp and Git isolation, evidence custody, and exact-head verification. Each packaged CLI entrypoint SHALL retain passing and rejecting real-process smoke coverage. Aggregate V8 line, branch and function coverage SHALL meet or exceed the pre-change baseline.

#### Scenario: An equivalent fixture path runs in process

- **WHEN** a fixture executes through an exported command or consumes reused setup data
- **THEN** the same positive and negative behavior and custody checks run with private inputs and exact repository identities
- **AND** executable transport, native lifecycle and CLI smoke checks still exercise real processes

#### Scenario: Native runner evidence is compared

- **WHEN** the candidate is evaluated for fixture process reduction
- **THEN** comparable macOS and Windows runs report baseline and candidate subprocess counts, wall times, and the five slowest suites
- **AND** each aggregate coverage measure meets its baseline with matching instrumentation and inventory
