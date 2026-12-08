## MODIFIED Requirements

### Requirement: Claude transcript overage and diagnostics

The runner SHALL accept a rejected Claude rate-limit event only during allowed overage followed by a valid successful result. Rejection diagnostics SHALL report only bounded protocol metadata and SHALL withhold transcript contents and credentials. Unsuccessful result diagnostics SHALL include `is_error`, `stop_reason`, and `terminal_reason` using booleans, allowlisted protocol literals, or fixed labels.

#### Scenario: Explicit overage transition

- **WHEN** a Claude rate-limit event has rejected status, allowed overage and a true overage-use flag, and the transcript has a valid successful terminal result
- **THEN** the transition does not invalidate the verdict

#### Scenario: Unrecovered rejection

- **WHEN** any required overage flag is absent or mismatched on a rejected event
- **THEN** the runner withholds the verdict and reports bounded type, subtype, rate-limit status, and available overage flags

#### Scenario: Unsuccessful Claude result

- **WHEN** a Claude result fails protocol validation, including a success subtype with `is_error` set to true
- **THEN** the runner withholds the verdict and reports bounded `is_error`, `stop_reason`, and `terminal_reason` metadata
- **AND** missing or unrecognized fields use fixed labels, with arbitrary strings, objects, and result contents withheld
