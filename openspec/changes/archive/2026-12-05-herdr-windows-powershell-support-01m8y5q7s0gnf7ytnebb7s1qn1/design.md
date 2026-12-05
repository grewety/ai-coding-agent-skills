---
metadata_version: 1
artifact: design
change: herdr-windows-powershell-support-01m8y5q7s0gnf7ytnebb7s1qn1
---

## Context

The Windows audit observed Herdr Desktop through `hc.exe` 0.1.23 and standalone `herdr.exe` 0.9.5. Core exposes a Windows named pipe and `HC_SCOPE`, `HC_TERMINAL_ID` and `HC_TERMINAL_SOCKET`. Standalone uses `HERDR_ENV=1` and its own socket, normally `%APPDATA%\herdr\herdr.sock`. A standalone command against a Core-only host reported `server_not_running`. Live read-only CLI help describes `hc run`, `send`, `keys`, `wait`, `read`, `get`, `kill` and `rm`. Support claims depend on the exact lifecycle evidence.

## Goals / Non-Goals

Prove deterministic native Windows PowerShell supervision, preserve existing Linux/macOS Herdr and Orca workflows, and expose unsupported operations as fail-closed boundaries. Vendor binary changes, Windows PowerShell 5.1, cmd.exe and wiki writes are outside this change.

## Decisions

1. **Bind the selected runtime before constructing commands.** Resolve the selected trusted executable and check its version and attachment, including native case-insensitive `Path` and `PATHEXT` handling and the standalone `HERDR_BIN_PATH` override. Treat Core and standalone environment values as hints. Reconcile runtime, scope, transport and exact terminal identity against the recorded Driver/worktree before interaction. For standalone `server_not_running`, explain how to explicitly select Core or establish standalone attachment. Never try another route automatically or retry an uncertain launch without identity reconciliation.
2. **Preserve each helper's role.** Extend `handover-write.mjs` reporting while preserving its checkpoint writer/readback behavior. Edit the existing `terminal-adapters.md`, `herdr-pane-state.mjs` and `herdr_lifecycle_watch.mjs` in place to preserve the 50-file package boundary and read-only helper roles. Keep native phase acceptance bound to the authoritative checkpoint. Accept structured output from stdout and capture stderr separately so PowerShell profile diagnostics cannot corrupt JSON or become state evidence.
3. **Document literal PowerShell invocation and recovery.** Use native argument passing and single-quoted one-line grant text of at most 650 characters with literal dollar signs and spelled-out USD caps. Cover environment and secret setup with private inputs, Windows OpenSSH Agent availability, `$env:HERDR_AGENT`, scratch paths under `$env:TEMP` or platform state, standalone tab/pane and plain-terminal fallback, and runtime-specific bounded wait with a PowerShell observation fallback. Scope examples to verified commands or label them unverified. Use `codex --no-daemon` for Codex launched inside Core.
4. **Require a disposable live qualification.** With separate authority, bind Windows, PowerShell and exact Herdr/client versions, isolate `HC_SESSION` and scratch configuration as appropriate, and record Core status/list, launch with exact cwd, literal prompt, wait/read/get, atomic handover reconciliation and cleanup of only the pilot's terminal. Never stop or restart the operator's Core. Exercise the standalone route only with qualified attachment and authority. Retain a diagnostic and read-only fallback for each unproved operation. Verify portable fixture paths across OSes and preserve existing no-regression gates.
5. **Publish consistent requirements.** Synchronize both owning skill/category contracts, applicable companion declarations (including `PROJECT.md` wherever used), public guides, affected marketplace bundle versions and packaging assertions. The current capability spec is promoted during authorized delivery. Queue wiki adapter guidance and the direct `node scripts/wiki.mjs recap` hook for separately authorized post-shipment reconciliation.

## Risks / Trade-offs

- A stale terminal or false-positive environment match can misroute a Driver request. Require exact binding, reject ambiguity, and reconcile before retry.
- PowerShell and ConPTY can change argument and screen behavior. Prove literal receipt on the intended terminal and preserve distinct monitor and native checkpoint evidence.
- A live Core host can contain operator sessions. Use a uniquely named disposable terminal, record ownership and limit cleanup to that terminal.
