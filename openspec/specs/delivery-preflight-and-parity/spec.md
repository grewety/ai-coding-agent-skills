---
metadata_version: 1
artifact: spec
capability: delivery-preflight-and-parity
---
# delivery-preflight-and-parity Specification

## Purpose

Detect local delivery feasibility problems early and verify deployed distribution bytes against the built artifact inventory.

## Requirements

### Requirement: Fast local delivery preflight
The delivery CLI SHALL provide a local preflight reporting script byte limits, packaged skill counts, review packet and cost estimates, and Hermes environment readiness without launching paid review.

#### Scenario: Feasible inputs
- **WHEN** valid inputs are checked on the documented comparable local runner
- **THEN** the command completes in under two seconds, reports each measurement and configured cap, resolves the Hermes source and Python path, and reports the baseline diff invocation.

#### Scenario: Limits or inputs fail
- **WHEN** a changed or packaged script exceeds 65,536 bytes, either affected skill exceeds 50 packaged files, estimated packets or maximum cost exceed the configured cap, or Hermes readiness cannot be established
- **THEN** the command returns a non-success structured result naming the failed or unknown predicate without granting execution or spending authority.

### Requirement: Live distribution parity
The project SHALL provide a deterministic Node CLI comparing every built distribution file with the corresponding live Pages bytes and returning structured counts and failures.

#### Scenario: All files match
- **WHEN** every built file is available at its corresponding Pages URL and has identical bytes
- **THEN** the result reports files, matched and an empty failures array.

#### Scenario: Deployment is incomplete or differs
- **WHEN** a file is missing, a response is non-200, bytes differ, or bounded propagation retries expire
- **THEN** the result identifies each failure and exits unsuccessfully; a network failure cannot be treated as parity.
