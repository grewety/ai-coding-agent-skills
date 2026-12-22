## MODIFIED Requirements

### Requirement: Resolve and diagnose OpenSpec relationships offline
Wiki SHALL verify identity offline, honor config-only pointers and keep local planning/vault-only bindings
#### Scenario: Shared planning
- WHEN no planning dirs, string/shared map pointer
- THEN overlap/planner use matching private/registered store, reject ID clashes
#### Scenario: Dedicated worktree
- WHEN unsafe or missing canonical project/store binding
- THEN fail without shared fallback
#### Scenario: Relationship health
- WHEN malformed or locally shadowed pointers or inert references/presets/lifecycle/context/rules/operations
- THEN doctor/reconcile/env report locally, reject malformed config-only routes
#### Scenario: Effective configuration
- WHEN pointer sets skillsScope/githubCopilot
- THEN keep local, doctor/env show scope/store operations, skip self references, flag invalid/unavailable governing references
#### Scenario: CLI readiness
- WHEN env finds OpenSpec
- THEN show origin/store, shell-free doctor/context readiness only on 2.4.2+
