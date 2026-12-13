## ADDED Requirements

### Requirement: Quiet Driver supervision
The Supervisor SHALL suppress Driver notifications without altering global preferences, sandbox rules or phase grants.

#### Scenario: Dispatch a Driver
- **WHEN** a Supervisor starts a Driver
- **THEN** qualified Orca orchestration uses a coordinator-owned worker and never marks a Driver workspace unread
- **AND** Windows Core uses `hc run --bg --no-parent --no-notify` and POSIX Herdr uses `herdr tab create --no-focus` with Driver sounds and toasts muted
- **AND** raw Codex Driver launches include `-c tui.notifications=false`

#### Scenario: Request operator input
- **WHEN** a numbered governance Decision Card needs an operator decision
- **THEN** only the Supervisor may alert the operator or mark its own Orca workspace unread and it clears the marker on resolution
- **AND** routine Driver stops remain silent
