# Native Delivery Portability Delta

## ADDED Requirements

### Requirement: Equivalent native fixture process reduction

The macOS and Windows fixture suites SHALL reduce child-process launches through fixture reuse and equivalent production Git reads. The suites SHALL preserve private home, temp and Git isolation, custody, exact-head and negative controls, and passing and rejecting subprocess smoke tests for every packaged CLI entrypoint. Aggregate V8 line, branch and function coverage SHALL meet or exceed baseline.

#### Scenario: An equivalent fixture path runs in process

- **WHEN** a fixture executes through an exported command, consumes reused setup data or exercises a batched production Git read
- **THEN** the same positive and negative behavior and custody checks run with private inputs and exact repository identities
- **AND** executable transport, native lifecycle and CLI smoke checks still exercise real processes

#### Scenario: Native runner evidence is compared

- **WHEN** the candidate is evaluated for fixture process reduction
- **THEN** on the same runner class per OS, the candidate shows at least 5% lower median full-suite wall time on both macOS and Windows, reports wall times and the five slowest suites, and reports subprocess counts by executable for each of the seven cold-inventory fixtures, including or explicitly accounting for CLI descendants
- **AND** on each OS, the combined spawn count for the seven fixtures is strictly lower than baseline, and an increase for any one fixture blocks performance credit
- **AND** unchanged, regressed or immaterial wall time on either OS blocks credit
- **AND** the serial control passes and, separately on Windows, macOS and Linux, each candidate aggregate V8 line, branch and function coverage measure meets or exceeds its host baseline with matching instrumentation and inventory
