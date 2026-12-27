## MODIFIED Requirements

### Requirement: Launch interactive Core agents in the caller's space
Herdr Core Driver dispatch and Core Supervisor rotation SHALL launch the interactive agent executable directly in the Core PTY on POSIX and Windows and register the live agent in the agents sidebar. The launch SHALL use the explicit space override or the resolved caller space when available. Supervised Drivers SHALL require an explicit valid space override or a verified caller space on the selected Core attachment.
#### Scenario: Interactive Core launch
- **WHEN** a qualified Core runtime launches an authorized Driver or rotation successor
- **THEN** the TUI is watchable and steerable in the PTY, free of shell wrappers and output redirection. Codex uses its interactive no-daemon route. Limit plain or non-interactive exec to read-only reviewers or bounded diagnostics.
- **AND** Windows regular Driver launch checks use the owned terminal's live non-shell agent, first-message delivery when reported, and resolved space alongside existing worktree, input and observation guards.
#### Scenario: Caller space and override
- **WHEN** the verified caller terminal has a `herdr.space` and optional `ovis.workspace`, or the operator supplies `--space <id>`
- **THEN** apply the override before inherited space and pass the resolved `herdr.space`.
- **AND** carry a verified caller `ovis.workspace` when the resolved space equals the caller space. An override to a different or unverified caller space carries only the explicit `herdr.space`. Omit `herdr.tab` and `herdr.seen` in every case.
#### Scenario: Caller outside a space
- **WHEN** no override is given and either verified caller context has no space or there is no caller terminal
- **THEN** block direct interactive Driver dispatch. Rotation successors SHALL omit space labels and preserve Core's native placement.
#### Scenario: Windows regular profile
- **WHEN** a regular Windows run has no resolved space
- **THEN** refuse `direct: true` interactive Drivers before launch. Non-direct runs including `route: "plain"` with `readOnly: true` retain native placement.
#### Scenario: Verify Driver placement
- **WHEN** a Supervisor launches a Driver using a valid override or live caller labels verified by `hc get "$HC_TERMINAL_ID" --json`
- **THEN** reject empty or malformed overrides before launch. Require `hc get <handle> --json` to identify the launched live terminal and confirm `labels["herdr.space"]` equals the selected space before accepting dispatch.
- **AND** stop on missing or mismatched evidence and report the handle for reconciliation without retry or further input. The standalone helper and any run without proven terminal ownership SHALL leave the terminal running. Windows `runCoreLifecycle` may tear down a proven owned terminal after verifying identity with `checkSpace: false` and retaining the binding in evidence.
#### Scenario: Caller lookup fails
- **WHEN** a caller terminal identifier is present but `hc get` fails or returns a different or unverifiable caller identity on the selected attachment
- **THEN** block dispatch if there is no explicit space override. With an explicit override and an independently verified Core attachment, use only the explicit `herdr.space`. Skip automatic cleanup when the caller's identity is unverified.
