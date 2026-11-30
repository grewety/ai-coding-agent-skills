## ADDED Requirements

### Requirement: Orca worker interaction qualification
The worker workflow SHALL preserve the qualified Direct-CLI route when invoked from an Orca environment. It SHALL require independent qualification of native process, session identity, read-only and interaction boundaries before advertising an Orca same-session worker route.

#### Scenario: Orca is installed but unqualified
- **WHEN** an Orca environment is observed without matching worker interaction qualification
- **THEN** the workflow retains the explicitly selected qualified Direct-CLI route and does not infer a fallback or interaction capability from the environment

#### Scenario: Native interaction is qualified
- **WHEN** an Orca worker interaction route is separately qualified for the exact host and session boundary
- **THEN** it may be selected only under its existing role, authority and sandbox restrictions
