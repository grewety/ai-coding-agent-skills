## MODIFIED Requirements

### Requirement: Quiet Driver supervision
Supervisor SHALL silence Driver alerts without changing global preferences, sandbox rules or phase grants.
#### Scenario: Dispatch a Driver
- **WHEN** the Supervisor dispatches an authorized Driver
- **THEN** qualified Orca uses a coordinator-owned worker and never marks Driver workspace unread.
- **AND** Direct interactive Core Driver dispatch on Windows and POSIX uses `hc run --bg --no-parent --no-notify --label "herdr.space=<space_id>"` and includes `--label "ovis.workspace=<name>"` for a verified matching workspace. Place all labels before `--` and launch the interactive agent directly. POSIX standalone Herdr uses `herdr tab create --no-focus` with verified quiet settings.
- **AND** raw Codex Drivers use `-c tui.notifications=false`.
#### Scenario: Request operator input
- **WHEN** a numbered Decision Card needs Operator input
- **THEN** only Supervisor may alert Operator or mark its own Orca workspace unread, clearing on resolution. Routine Driver stops stay silent.
