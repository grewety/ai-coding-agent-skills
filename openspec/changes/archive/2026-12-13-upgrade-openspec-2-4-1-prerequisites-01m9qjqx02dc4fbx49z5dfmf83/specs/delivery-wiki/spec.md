# Spec Delta

## MODIFIED Requirements

### Requirement: Resolve and diagnose OpenSpec relationships offline
The wiki SHALL honor config-only store pointers, preserve local planning and vault-only bindings, and verify identity offline.

#### Scenario: Shared planning
- **WHEN** a checkout without planning directories declares a string or shared map pointer
- **THEN** overlap and wave planning use the matching private or registered store and reject identity conflicts

#### Scenario: Dedicated worktree
- **WHEN** a dedicated pointer lacks a safe binding to the canonical project and matching store
- **THEN** resolution fails without shared fallback

#### Scenario: Relationship health
- **WHEN** pointers are malformed, shadowed by local planning or carry inert references, presets, lifecycle, context, rules or operations
- **THEN** doctor, reconcile and environment inspection report issues locally and reject malformed config-only routing

#### Scenario: Effective configuration
- **WHEN** a pointer carries skillsScope or githubCopilot
- **THEN** both stay local, doctor and environment inspection report scope and store operations, and relationship checks skip self references and report invalid or unavailable governing references

#### Scenario: CLI readiness
- **WHEN** environment inspection finds OpenSpec
- **THEN** it reports origin and store, doctor and context readiness only for 2.4.1+ without a shell
