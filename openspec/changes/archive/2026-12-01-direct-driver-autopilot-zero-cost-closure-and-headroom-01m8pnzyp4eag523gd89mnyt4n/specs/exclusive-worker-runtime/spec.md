## ADDED Requirements

### Requirement: Optional exclusive sub-worker route
The exclusive worker runtime SHALL remain an explicitly selected sub-worker isolation route with its existing qualification, claim, containment and settlement requirements.

#### Scenario: Exclusive mode selected
- **WHEN** an adopting project explicitly selects exclusive worker runtime
- **THEN** the Driver uses the qualified bounded sub-worker route and retains its original settlement evidence.

#### Scenario: Direct Driver mode
- **WHEN** exclusive worker runtime is not selected
- **THEN** the direct Driver route does not require an exclusive sub-worker dispatch.
