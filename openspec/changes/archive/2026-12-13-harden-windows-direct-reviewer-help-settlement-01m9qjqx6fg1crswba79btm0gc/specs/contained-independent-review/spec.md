## ADDED Requirements

### Requirement: Windows native help settlement evidence

The reviewer SHALL use the pending adapter only for Windows metadata probes. It SHALL require complete Job evidence, settled pipes and a zero exit before accepting help. Supervisor failures SHALL retain bounded structured diagnostics without disclosing reviewer input or credentials.

#### Scenario: Native metadata probe
- **WHEN** `observeDirectRuntime` checks `--version`, `--help` or the conditional `--max-turns` parser on Windows
- **THEN** it selects the pending adapter with `metadata: true`

#### Scenario: Initial supervisor probe or packet execution
- **WHEN** `observeSupervisor` checks the supervisor or `runDirectPacket` launches a review packet on Windows
- **THEN** the shared byte-identical `review-direct-supervisor.py` runs directly without the metadata adapter and fails closed on incomplete Job evidence

#### Scenario: Job membership changes during enumeration
- **WHEN** a capped or partial enumeration occurs during leader exit in a Windows metadata probe
- **THEN** the supervisor keeps the tree pending within existing deadlines and accepts settlement only after complete evidence rules out live descendants

#### Scenario: Uncertainty persists
- **WHEN** the supervisor cannot establish settlement within its bounds
- **THEN** help fails closed and existing tree termination and capture limits remain enforced

#### Scenario: Helper fails
- **WHEN** the helper fails to start, exits unsuccessfully, exceeds its watchdog or emits invalid output
- **THEN** the caller receives supervisor-failed with false quiescence and a bounded cause including available helper status and safe error detail
