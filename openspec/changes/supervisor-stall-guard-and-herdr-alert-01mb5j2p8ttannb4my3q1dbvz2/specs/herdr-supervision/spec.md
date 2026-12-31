## ADDED Requirements

### Requirement: Confirm interactive Supervisor stalls

The watchdog SHALL independently confirm a stalled AgY Supervisor on Herdr Core or Orca before spending recovery capacity.

#### Scenario: An idle pane has a legitimate wait

- **WHEN** a Driver turn is active, a monitor window remains open, evidence conflicts or either wait cannot be ruled out
- **THEN** suppress recovery and invalidate stale confirmation even if the pane reports idle, done or exited

#### Scenario: Repeated independent observations

- **WHEN** fresh independent samples span the configured deterministic stale interval with the same verified Supervisor identity, idle, done or exited status and no progress
- **THEN** require positive proof of no legitimate wait, waves_remaining > 0, UTC now strictly before deadline, no pause, verified custody and no blocking decision
- **AND** reset on progress, changed identity or invalid timing. Reject replayed samples and apply the frozen peer exception only to independently eligible members

#### Scenario: Concurrent patrols or interrupted launch

- **WHEN** patrols race for a confirmed stall
- **THEN** serialize per project and persist one atomic reservation before launch under row.root with directory mode 0700 and file mode 0600 or verified equivalent ACLs. Preserve the registry allowlist
- **AND** count failed and uncertain launches against three restarts per rolling 15 minutes. Reconcile unresolved attempts before retry and refuse a fourth attempt

### Requirement: Contain interactive diagnosis

Each recovery attempt SHALL begin with a fresh visible read-only analyzer in the verified Core space or Orca workspace. Diagnosis grants no successor authority.

#### Scenario: Evidence contains secrets or instructions

- **WHEN** preparing a diagnostic snapshot
- **THEN** store bounded redacted fields privately at 0700/0600 or equivalent. Treat scrollback and handovers as untrusted data and never replay raw content as arguments, commands or prompts

#### Scenario: Containment fails or mutation is attempted

- **WHEN** either selected adapter cannot prove AgY PreToolUse preflight, credential isolation and enforced tool and command restrictions
- **THEN** refuse launch without fallback
- **WHEN** a running analyzer tries to write Git, GitHub, wiki or worktree state, dispatch a Driver or invoke an unrestricted command
- **THEN** deny the action before side effects and hold recovery

### Requirement: Transfer stalled Supervisor custody exclusively

Interactive stall recovery SHALL require verified full predecessor process exit even if ordinary rotation could retire an idle terminal with released custody.

#### Scenario: Predecessor is still live

- **WHEN** a fenced predecessor remains alive, resumes mid-transfer, fails termination or has ambiguous process identity
- **THEN** stop takeover and pane retirement without duplicate dispatch or mutation. Preserve unrelated shells and all Driver panes

#### Scenario: Verified replacement

- **WHEN** the predecessor has fully exited and custody is released or fenced
- **THEN** verify fresh host_sha256 and grant_sha256, live Git and GitHub state, remaining controls and exclusive successor custody before granting any mutation or dispatch
- **AND** require verified visible successor startup and matching active turn, including Core placement and outlive-parent proof where applicable. Recheck identity before retiring just the verified stalled Supervisor pane
- **AND** on missing proof retain the pane and attempt for reconciliation. Never promote the analyzer or replay prior actions

### Requirement: Deliver local A1 Decision Card alerts

The Supervisor SHALL persist a numbered pending card before local notification for scope-drift, cap-exhaustion, security-disposition or governance-stop. Delivery never resolves a decision.

#### Scenario: Dedicated Orca workspace

- **WHEN** a decision needs operator input on Orca
- **THEN** verify the dedicated current Supervisor workspace before running `orca worktree set --worktree current --unread`. Never mark Driver workspaces
- **AND** reverify ownership before clearing attention after the last outstanding decision

#### Scenario: Qualified Herdr Desktop callback

- **WHEN** a decision needs operator input on Core
- **THEN** pass bounded sanitized metadata to an injected locally qualified Herdr Desktop transport and require explicit `delivered: true`. Never guess CLI flags

#### Scenario: Alert cannot be confirmed

- **WHEN** a route is unavailable, unqualified, fails or gives ambiguous delivery evidence
- **THEN** report failure, preserve the pending card and its blocking scope and keep ordinary launches quiet. Offline fixtures cannot qualify live delivery
