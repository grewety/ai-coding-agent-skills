## MODIFIED Requirements

### Requirement: Consistent release train roles
The Supervisor skill SHALL own harness-neutral dispatch, monitoring and escalation rules and prompt templates without model, repository or personal path pins. Distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer
#### Scenario: Parallel changes
- WHEN qualified independent Drivers use separate worktrees
- THEN each needs change authority, Supervisor reconciles without implementation writes
#### Scenario: Historical evidence
- WHEN replaying serialized role IDs
- THEN accept unchanged without new authority

### Requirement: Quiet Driver supervision
Supervisor SHALL silence Driver alerts without changing global preferences, sandbox rules or phase grants
#### Scenario: Dispatch a Driver
- WHEN dispatching
- THEN qualified Orca uses a coordinator-owned worker and never marks Driver workspace unread
- AND Windows Core uses `hc run --bg --no-parent --no-notify`, POSIX Herdr uses `herdr tab create --no-focus`, both mute Driver sounds/toasts
- AND raw Codex Drivers use `-c tui.notifications=false`
#### Scenario: Request operator input
- WHEN a numbered Decision Card needs Operator input
- THEN only Supervisor may alert Operator or mark its own Orca workspace unread, clearing on resolution. Routine Driver stops stay silent
