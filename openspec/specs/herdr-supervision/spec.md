---
metadata_version: 1
artifact: spec
capability: herdr-supervision
---
# herdr-supervision Specification

## Purpose

Define how Supervisors bind and monitor native Windows Herdr runs and transfer interactive Core session custody safely.

## Requirements

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL select Herdr Core/standalone explicitly, verify exe/runtime/attachment pre-launch/interaction & bind existing terminals to exact Driver/worktree. Honor Windows paths/extensions/standalone override; env aids discovery only
#### Scenario: Authorized launch
- WHEN proved launch grant/runtime/attachment/scope/worktree cwd, prior launch reconciled
- THEN one terminal; verify exact terminal/worktree pre-prompt; reconcile uncertain creation read-only pre-retry
#### Scenario: Explicit Core on PowerShell
- WHEN selected Core client/pipe/scope/terminal match exact Driver/worktree
- THEN qualified Core session commands; proved Driver checkpoint governs phase acceptance
#### Scenario: Standalone failure
- WHEN unproved standalone incl. Core-only server_not_running
- THEN report missing attachment/explicit supported recovery; bar automatic Core selection/Driver launch/prompt
#### Scenario: Uncertain handover/output
- WHEN terminal ID/delivery/handover ambiguous/mismatched/missing
- THEN keep checkpoint; reconcile read-only; no duplicate launch/prompt

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL prove exact versions live, preserve literal input/live sessions, bound waits, isolate profile diagnostics from structured results
#### Scenario: Disposable Core pilot
- WHEN separately authorized on pinned Windows/PowerShell/Herdr Core
- THEN private status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation, owned terminal cleanup; keep live Core/unrelated terminals
#### Scenario: Unverified capability
- WHEN exact standalone/Core capability untestable/unproved
- THEN report limits, proved fallback/read-only only; keep qualified Linux/macOS Herdr & Orca

### Requirement: Verify Windows Herdr runtime before agent launch
Harness SHALL verify explicit supported profile/runtime, exe/version, attachment/interaction pre-launch; fail closed without Orca/bare shell/other fallback
#### Scenario: Invalid profile
- WHEN profile absent/unsupported
- THEN preflight error; no terminal/input
#### Scenario: Unproved regular attachment
- WHEN regular run: unverified Core, server_not_running or standalone/Core hints conflict with attachment
- THEN fail preflight; no terminal/input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
Supervisor SHALL expose explicit Windows Core regular/test profiles; bind regular Drivers/implementers to approved linked worktrees/exact owned terminals & isolate tests
#### Scenario: Authorized regular run
- WHEN regular Driver/implementer has approved registered linked worktree/role/launch/input grants
- THEN check canonical cwd/worktree; one unique owned background terminal; log Core ID/address/creation time/PID, dir device/file ID. Keep approved records/cache/agent state/worktree; Core Codex no-daemon; reverify pre-input/bounded observation/cleanup; long prompts via verified private attempt-bound file off argv
#### Scenario: Replaced regular resources
- WHEN registered worktree/runtime/terminal changes pre-input/teardown
- THEN fail closed; keep replacement/unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
Opt-in PowerShell 7+ harness SHALL need explicit Herdr runtime, proved attachment & run-owned session/terminal/checkout/records/cache roots/agent profiles pre-launch
#### Scenario: Attached Core test
- WHEN authorized supported Core/client test on Windows
- THEN exact exe/version/named pipe/test-session ID; private session/config, isolated checkout/agent state, unique background terminal; launch Core Codex no-daemon
#### Scenario: Unproved transport/isolation
- WHEN absent attachment, standalone server_not_running, ambiguous transport/exposed personal profile
- THEN report failed prerequisite pre-launch/input; keep sessions; no implicit adapter swap

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts to proved owned terminals, observe exact native completion & keep private transcript/lifecycle proof by deadline
#### Scenario: Test observation
- WHEN supported integrated/plain-terminal/detached agent starts in owned terminal
- THEN keep PowerShell dollars/USD/apostrophes in supported ≤650-char prompts; native/outer wait deadlines; bind transcript/completion to exact terminal/attempt; known-agent idle alone insufficient
#### Scenario: Regular input then idle
- WHEN regular Driver/implementer gets dollar/apostrophe prompt or long-input attempt pointer
- THEN keep approved input, observe owned terminal by native/outer deadlines; bind handover/exit proof to attempt & terminal readback; idle alone insufficient; keep relevant private transcript/lifecycle proof pre-teardown
#### Scenario: PowerShell diagnostics
- WHEN diagnostics accompany structured output
- THEN parse output; separate diagnostics

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement & remove only owned terminal resources, even on timeout/partial launch. Keep live Core without hc server stop/restart; keep approved regular worktree/agent state, release test scratch or explain quarantine
#### Scenario: Regular failure/timeout
- WHEN regular agent fails/times out after owned terminal identified
- THEN keep available private transcript/handover/lifecycle proof; reconcile settlement, kill/remove owned terminal only, verify absence; keep regular assets per teardown rule
#### Scenario: Core test timeout
- WHEN Core test overruns
- THEN keep available proof, reconcile terminal/children, idempotently kill/remove only owned terminal, verify absence pre-release; report failure, quarantine unresolved scratch if settlement unproved
#### Scenario: Uncertain terminal creation
- WHEN launch unproved
- THEN reconcile original via runtime inventory pre-retry; no duplicate/untracked terminal; keep unrelated terminals/live Core

### Requirement: Qualify Windows test-agent capabilities from live evidence
Project SHALL distinguish offline fixtures/bounded Windows live proof; publish only proved exact Herdr/agent qualifications
#### Scenario: Native Windows qualification
- WHEN assessing Core matrix
- THEN private exact-version launch/prompt/observation/capture/teardown proof for both profiles, ≥1 integrated & ≥1 plain-terminal/detached agent. Unproved combos unqualified; qualify standalone interaction separately; no live agents in default cross-platform offline tests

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

### Requirement: Bind every wave slot to a live Core Driver
The Supervisor SHALL limit `--wave-launch` to fresh slots, verify the selected Core attachment and caller placement before wave mutation, launch each Driver directly and require fresh proof of its private binding before every input. Only `--batch-grant` and existing qualified decision routes may continue or unblock a live Driver.

#### Scenario: An existing Driver blocks the wave
- **WHEN** any `--wave-launch` slot has a live Core Driver or an unretired launch record, even if its terminal cannot be found
- **THEN** refuse the entire wave before creating branches, worktrees, records or terminals or sending input. Preserve the existing Driver and evidence

#### Scenario: Fresh slot after retirement
- **WHEN** a change has prior Driver history or an existing `driver-handover.json`
- **THEN** require `retired: true` and a valid `retired_at` matching the change, prior phase and attempt in the Supervisor's private launch record, private launch history or `$RECORDS_ROOT/<change_id>/driver-retirement.json`
- **AND** independently confirm the prior terminal is absent from live `hc ls --json` and no live session binding remains
- **AND** reuse the clean, unoccupied linked worktree on the change branch with `HEAD` at the exact base, frozen plan or verified checkpoint commit specified by fresh phase authority. Create a worktree at an unused path only if none exists
- **AND** refuse the wave before mutation on a dirty worktree, wrong branch, occupied session or commit mismatch

#### Scenario: Multiple approved Drivers
- **WHEN** a wave of first-time Drivers with no handovers, live terminals, unretired launch records or existing worktrees passes admission on a qualified host
- **THEN** create distinct clean linked worktrees on the approved branches at the verified base and launch each with a fresh attempt UUID and its own cwd using `hc run --bg --no-parent --no-notify`
- **AND** invoke `codex --no-daemon -c tui.notifications=false` or independently qualified interactive `claude` or `agy`. Use the verified caller's `herdr.space` or valid explicit override and inherit `ovis.workspace` only for a verified matching space

#### Scenario: Initial pointer follows verified idle startup
- **WHEN** the Supervisor launches a wave Driver
- **THEN** start it idle with no prompt in `hc run` and verify the live Core ID, `id`, `address`, `created_ms`, `pid`, `attempt`, `agent`, `herdr.space` and `cwd`
- **AND** only after rechecking that binding send the literal single-line brief pointer of at most 500 characters once via separate `hc send`. Use `hc keys <address> enter` only for the verified pending draft after another binding check

#### Scenario: Core 0.1.23 idle receipt
- **WHEN** prompt-free `hc run --bg` returns `address`, `agent`, `cwd`, `name`, `state` and `turn` without `first_message`
- **THEN** accept that receipt shape, verify the live binding and independently verify the subsequent pointer relay
- **AND** treat `first_message.sent: false` as a delivery failure only when the run carried a message

#### Scenario: Startup proof fails
- **WHEN** a message-bearing run reports `first_message.sent: false` in the receipt or live lookup, or any run has malformed receipt or live fields or lacks a matching live agent, terminal identity, attempt, cwd or space
- **THEN** hold without further input or another launch and retain the attempt and any known handle privately for reconciliation
- **AND** absence of an optional first-message field cannot prove delivery

#### Scenario: Address reused after publication
- **WHEN** a fresh check immediately before a pointer or decision relay differs from the private Core ID, terminal ID, address, creation time, PID, attempt, agent, space or worktree directory identity
- **THEN** withhold input even if the decision is current. Preserve the caller, unrelated terminals and original records
