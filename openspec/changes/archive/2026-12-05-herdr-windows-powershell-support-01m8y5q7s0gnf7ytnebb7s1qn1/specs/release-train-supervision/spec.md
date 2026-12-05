## ADDED Requirements

### Requirement: Explicit native Windows Herdr binding

The Supervisor SHALL explicitly select Herdr Core or standalone Herdr and verify the corresponding executable, runtime and attachment before launching or interacting with a terminal. Actions on an existing terminal SHALL also require its exact Driver and worktree binding. Windows executable discovery SHALL honor native path and executable extension rules and the supported standalone override. Core and standalone environment indicators SHALL serve as discovery hints only.

#### Scenario: Authorized fresh launch
- **WHEN** the Supervisor has verified launch authority, the selected runtime, its attachment and scope, and the intended worktree cwd, and has reconciled any prior launch attempt
- **THEN** permit one terminal creation and read back the created terminal's exact identity and worktree binding before any prompt
- **AND** if the creation result is uncertain, use read-only reconciliation before considering a retry

#### Scenario: Explicit Core selection on Windows PowerShell
- **WHEN** Herdr Core is selected and its exact client, named-pipe attachment, scope and terminal identity agree with the verified Driver and worktree
- **THEN** use the qualified Core commands for that session
- **AND** leave phase acceptance to the verified Driver checkpoint

#### Scenario: Standalone discovery or attachment fails
- **WHEN** standalone Herdr is selected but has no verified standalone attachment, including when a Core-only session returns `server_not_running`
- **THEN** report the missing standalone attachment and the supported explicit recovery choices
- **AND** neither substitute Core automatically nor start or prompt a Driver

#### Scenario: Handover binding or terminal output is uncertain
- **WHEN** terminal identity, delivery, or handover evidence is ambiguous, mismatched or unavailable
- **THEN** preserve existing checkpoint state and reconcile by read-only observation
- **AND** stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision

Windows PowerShell Herdr support SHALL be limited to capabilities demonstrated by exact-version native live qualification. The workflow SHALL preserve native PowerShell literal input, bound waits, keep profile diagnostics separate from structured output, and preserve the operator's live sessions.

#### Scenario: Bounded disposable Core pilot
- **WHEN** separately authorized on the pinned Windows, PowerShell and Herdr Core runtime
- **THEN** privately retain evidence for status and terminal discovery, disposable launch with the exact cwd, literal dollar sign and USD prompt receipt, bounded wait and readback, authoritative handover reconciliation, and cleanup of the owned terminal
- **AND** leave the operator's Core service and unrelated terminals untouched

#### Scenario: Capability remains unverified
- **WHEN** an exact standalone or Core capability cannot be exercised or its result cannot be proved
- **THEN** describe the observed limitation and provide only a verified fallback or read-only inspection
- **AND** preserve the qualified Linux and macOS Herdr and Orca routes
