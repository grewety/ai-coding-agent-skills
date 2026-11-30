## MODIFIED Requirements

### Requirement: Measured test-suite performance
The project SHALL measure test performance on comparable baseline and candidate runners and preserve behavioral and security coverage through equivalent test refactoring.

#### Scenario: Performance acceptance
- **WHEN** the full test suite is profiled and optimized
- **THEN** retain baseline and candidate full-suite wall and CPU timings and the five slowest suite timings on the same comparable runner
- **AND** require at least 50 percent lower wall time and 55 percent lower CPU time, at most 26 seconds wall and 380 CPU-seconds on the 32-core baseline host, and at most 58 seconds wall and 240 CPU-seconds with local four-core affinity (taskset -c 0-3 npm test); observe GitHub Actions 4-vCPU CI during finish

#### Scenario: Equivalent coverage and hygiene
- **WHEN** repetitive subprocess tests, tombstones, historical archive assertions or literal version pins are refactored
- **THEN** retain equivalent behavioral and security checks, positive and negative real-process CLI smoke, active and archive metadata validation, synthetic promotion coverage and export budgets
- **AND** require aggregate V8 line, branch and function coverage across scripts and skills at least equal to the pre-change baseline, at least 90 percent line coverage for review-preflight.mjs, passing parallel and serial suites, reliable contention tests and successful local-update cleanup

#### Scenario: Immutable Git read optimization
- **WHEN** delivery or independent review memoizes or batches Git reads
- **THEN** bound caching to immutable full-OID object, tree, ancestry and attribute-free diff reads keyed by verified physical object-store identity after live environment, canonical-root, topology and attribute-absence checks; preserve graft, replace-ref and alternate rejection and live working-tree status checks
