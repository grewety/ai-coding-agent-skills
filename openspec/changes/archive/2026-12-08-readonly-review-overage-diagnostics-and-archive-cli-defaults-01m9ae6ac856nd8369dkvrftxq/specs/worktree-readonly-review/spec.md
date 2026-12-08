## ADDED Requirements

### Requirement: Claude transcript overage and diagnostics

The runner SHALL accept a rejected Claude rate-limit event only when its overage status is allowed, overage is in use, and the transcript ends in a successful result that passes existing verdict checks. Event rejection diagnostics SHALL include only recognized protocol metadata for type, subtype, rate-limit status and available overage flags. Unknown values SHALL be withheld.

#### Scenario: Explicit overage transition

- **WHEN** a Claude rate-limit event has rejected status, allowed overage and a true overage-use flag, and the transcript has a valid successful terminal result
- **THEN** the transition does not invalidate the verdict

#### Scenario: Unrecovered rejection

- **WHEN** any required overage flag is absent or mismatched on a rejected event
- **THEN** the runner withholds the verdict and reports bounded event metadata without exposing transcript contents or credentials
