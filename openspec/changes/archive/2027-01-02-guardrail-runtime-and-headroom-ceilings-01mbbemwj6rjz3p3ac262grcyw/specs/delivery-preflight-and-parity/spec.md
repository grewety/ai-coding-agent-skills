## MODIFIED Requirements

### Requirement: Fast local delivery preflight
The delivery CLI SHALL provide a local preflight reporting script byte limits, packaged skill counts, review packet and cost estimates, and Hermes environment readiness without launching paid review.

#### Scenario: Feasible inputs
- **WHEN** valid inputs are checked on the documented comparable local runner
- **THEN** the command completes in under two seconds, reports each measurement and configured cap, resolves the Hermes source and Python path, and reports the baseline diff invocation.

#### Scenario: Limits or inputs fail
- **WHEN** a changed or packaged script exceeds 120,000 bytes, either affected skill exceeds 150 packaged files, estimated packets or maximum cost exceed the configured cap, or Hermes readiness cannot be established
- **THEN** the command returns a non-success structured result naming the failed or unknown predicate without granting execution or spending authority.

#### Scenario: Apply shared feasibility thresholds
- **WHEN** a local check measures 46 through 150 files per affected skill or a changed or packaged script of 50,000 through 120,000 bytes
- **THEN** the CLI SHALL report advisory pressure and accept those sizes under the policy in `scripts/limits.json` if all other checks pass
- **AND** a 901-line script within the byte ceiling SHALL trigger advice to split by domain without a line-count failure
