# Release train supervision delta

## MODIFIED Requirements

### Requirement: Fresh Supervisor rotation
After independent adapter qualification and live reconciliation, the successor SHALL use a fresh Supervisor session with only the compact, structured, verified handover. Core, standalone Herdr, Orca and Antigravity routes require separate proof.
#### Scenario: Adapter rotation
- **WHEN** an authorized successor uses a proved documented route
- **THEN** apply the fresh-session handover rule with no resume, continue, compaction, or hidden background conversation rotation.
#### Scenario: Adapter unavailable
- **WHEN** the adapter or handover is unproved
- **THEN** record the stop and leave the predecessor running.
#### Scenario: Core and standalone attachment
- **WHEN** `--adapter herdr-core` selects a verified Core attachment, or Core is the only supported runtime verified during implicit selection
- **THEN** use `hc` for launch, observation and cleanup.
- **AND** implicit ambiguous selection stops before launch. Explicit standalone Herdr and Orca use their existing routes and guards.

### Requirement: Quiet Driver supervision
Supervisor SHALL silence Driver alerts without changing global preferences, sandbox rules or phase grants.
#### Scenario: Dispatch a Driver
- **WHEN** the Supervisor dispatches an authorized Driver
- **THEN** qualified Orca uses a coordinator-owned worker and never marks Driver workspace unread.
- **AND** Core on Windows and POSIX uses `hc run --bg --no-parent --no-notify`. POSIX standalone Herdr uses `herdr tab create --no-focus` with verified quiet settings.
- **AND** raw Codex Drivers use `-c tui.notifications=false`.
#### Scenario: Request operator input
- **WHEN** a numbered Decision Card needs Operator input
- **THEN** only Supervisor may alert Operator or mark its own Orca workspace unread, clearing on resolution. Routine Driver stops stay silent.

## ADDED Requirements

### Requirement: Launch interactive Core agents in the caller's space
Herdr Core Driver dispatch and Core Supervisor rotation SHALL launch the interactive agent executable directly in the Core PTY on POSIX and Windows and register the live agent in the agents sidebar. The launch SHALL use the explicit space override or the resolved caller space when available.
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
- **THEN** omit space labels and preserve Core's native placement.
#### Scenario: Caller lookup fails
- **WHEN** a caller terminal identifier is present but `hc get` fails or returns a different or unverifiable caller identity on the selected attachment
- **THEN** block dispatch if there is no explicit space override. With an explicit override and an independently verified Core attachment, use only the explicit `herdr.space`. Skip automatic cleanup when the caller's identity is unverified.

### Requirement: Prove a Core successor before retirement
Core rotation SHALL launch with `--outlive-parent` and require verified live startup and active-turn evidence for the newly launched successor before returning `safeToRetirePredecessor: true`.
#### Scenario: Verified active successor
- **WHEN** `hc get` identifies the new owned terminal as live with a recognized non-shell agent, `first_message.sent` is absent or not false, the observed space matches the resolved target when present, and status is working or fresh `hc read` output proves the matching active turn
- **THEN** report that the predecessor may retire.
#### Scenario: Unproven successor
- **WHEN** any required proof is absent, contradictory or stale, the terminal shows a shell such as bash, zsh, sh or pwsh, `first_message.sent` is false, or the resolved space differs
- **THEN** retain the predecessor, with no stale Supervisor cleanup and `safeToRetirePredecessor: false`.
- **AND** report the attempted launch identity and exact successor handle when known, leave that terminal available for read-only reconciliation, and reconcile the existing attempt before permitting a retry.

### Requirement: Scope Core predecessor cleanup
After positive startup proof, Core rotation SHALL close only earlier Supervisor terminals verifiably retired or exited, or idle with independent proof of released wave custody, in the exact wiki root and applicable space. The caller retains responsibility for retiring its own terminal after consuming the positive rotation result.
#### Scenario: Stale predecessor and unrelated terminals
- **WHEN** `hc ls` discovery and exact `hc get` readback confirm a stale predecessor's identity, Supervisor naming or labels, wiki root and applicable space
- **THEN** kill and remove only that verified stale Supervisor using Core commands. Preserve the caller, successor, active Drivers, unrelated shells, unverified terminals and terminals in other spaces.
#### Scenario: Cleanup without a resolved space
- **WHEN** launch uses native placement without a resolved space, successor startup is verified, and the caller can be excluded or there is no attached caller
- **THEN** apply the same exact wiki, stale custody and ownership checks. Only candidates whose exact Core readback shows no `herdr.space` label are eligible. Preserve every space-labeled terminal.
#### Scenario: Rotation invoked inside the predecessor
- **WHEN** the current Supervisor terminal invokes rotation and successor startup is verified
- **THEN** exclude the calling terminal from automatic cleanup and return `safeToRetirePredecessor: true` so the caller can retire itself after consuming the result.

### Requirement: Budget rotation planning for readiness checks
Rotation SHALL give each wave-plan invocation at least the full sequential OpenSpec readiness budget per selected project plus overhead, and preserve a safe diagnostic if the outer deadline expires.
#### Scenario: Rotation planning on multiple projects
- **WHEN** rotation prepares the handover, resolves the pointer, or diagnoses an empty or blocked recommendation
- **THEN** each call allows all four 15-second readiness checks per selected project plus bounded overhead, including all-project selection.
#### Scenario: Timeout with empty stderr
- **WHEN** a wave-plan subprocess times out without writing stderr
- **THEN** surface the subcommand and effective timeout in milliseconds, omit raw executable paths, and leave the predecessor running.
