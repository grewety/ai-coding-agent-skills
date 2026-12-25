## MODIFIED Requirements

### Requirement: Fast local delivery preflight
The delivery CLI SHALL provide a local preflight reporting script byte limits, packaged skill counts, review packet and cost estimates, and Hermes environment readiness without launching paid review.

#### Scenario: Feasible inputs
- **WHEN** valid inputs are checked on the documented comparable local runner
- **THEN** the command completes in under two seconds, reports each measurement and configured cap, resolves the Hermes source and Python path, and reports the baseline diff invocation.

#### Scenario: Limits or inputs fail
- **WHEN** a changed or packaged script exceeds 65,536 bytes, either affected skill exceeds 60 packaged files, estimated packets or maximum cost exceed the configured cap, or Hermes readiness cannot be established
- **THEN** the command returns a non-success structured result naming the failed or unknown predicate without granting execution or spending authority.
