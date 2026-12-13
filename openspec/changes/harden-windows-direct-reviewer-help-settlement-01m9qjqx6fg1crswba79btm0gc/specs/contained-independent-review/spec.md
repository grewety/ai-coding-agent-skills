## ADDED Requirements

### Requirement: Windows native help settlement evidence

The reviewer SHALL treat an incomplete Windows Job snapshot as unresolved and require fresh complete process evidence, settled pipes and a successful zero exit before accepting help. Supervisor failures SHALL retain bounded structured diagnostics without disclosing reviewer input or credentials.

#### Scenario: Job membership changes during enumeration
- **WHEN** a capped or partial enumeration occurs during leader exit
- **THEN** the supervisor keeps the tree pending within existing deadlines and accepts settlement only after complete evidence rules out live descendants

#### Scenario: Uncertainty persists
- **WHEN** the supervisor cannot establish settlement within its bounds
- **THEN** help fails closed and existing tree termination and capture limits remain enforced

#### Scenario: Helper fails
- **WHEN** the helper fails to start, exits unsuccessfully, exceeds its watchdog or emits invalid output
- **THEN** the caller receives supervisor-failed with false quiescence and a bounded cause including available helper status and safe error detail
