## ADDED Requirements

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
