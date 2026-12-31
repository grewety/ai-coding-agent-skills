# Orca Driver adapter

## Quiet dispatch

When orchestration is qualified, launch each authorized Driver as a coordinator-owned
worker with `orca orchestration worker-start --from <supervisor_handle>` and the
bound dispatch arguments. Do not open human-owned `orca terminal create` or
`orca agent launch` tabs instead. Otherwise require a separately qualified
silent route. Raw Codex Drivers require `-c tui.notifications=false`. If Orca
lacks argv passthrough, verify an equivalent Driver-only configuration or stop.
Leave global preferences unchanged.

Never mark Driver workspaces `--unread`. Only the Supervisor may alert the
operator when a numbered governance Decision Card requires input. Verify the
current worktree belongs exclusively to the Supervisor before running
`orca worktree set --worktree current --unread`. After resolution recheck the
binding and clear that marker with `orca worktree set --worktree current --read`.
Keep routine completions and retries in the coordinator mailbox.

## Adapter qualification

Select Orca explicitly. Treat `ORCA_CLI_COMMAND`, `ORCA_DEV_REPO_ROOT`, terminal names and hooks as discovery hints. Resolve once with `node scripts/orca-driver-adapter.mjs resolve` from the package, then read the installed executable's `skills get orca-cli` and `skills get orchestration` guides. The resolver uses the command override, then the development executable, then `orca-ide` on Linux and `orca` on other hosts. Native Windows discovery uses case-insensitive `Path` and `PATHEXT`. An absolute executable override may contain spaces. Shell syntax, invalid paths and the Linux screen reader are rejected. Do not start a graphical application merely to perform discovery.

On Windows, automatic discovery prefers a directly executable candidate over batch shims. When discovery can only locate a candidate that needs an interpreter, it reports `shellFree: false`. Carry that value into route qualification and stop before sending an argument array to that executable.

The helper exports `resolveOrca`, `lookupExecutable`, `admitAction`, `rediscover`, `commandFor` and `submissionObservation`. It constructs literal argument arrays but does not execute them, maintain a journal or authenticate observations. Its command-line interface performs discovery only. Keep the executable, request text, session and journal in approved private evidence; never print request-bearing argument arrays. The Supervisor verifies the observations, persists the request before a send and executes only under the held phase grant. Do not use shell evaluation or select Herdr automatically.

Bind the exact runtime, worktree, terminal, native session, Driver, change, phase and request. Verify Driver absence before a fresh launch. Bind the selected agent to the authority, qualification and launch journal, and use `--surface terminal` for terminal-bound launches. If the launch is ambiguous, reconcile first and admit the `retry-launch` action only with an independently verified `current.launchRecovery` observation and the original journal `operationId` for the same agent. The retry uses `--retry-launch` with that ID.

Before launch, send or retry, bind the SHA-256 of the literal request to both the authority and the durable journal. Before sending, independently read back the current binding, native session, authority and request journal. Pass the parsed Orca JSON envelope and the CLI exit code to `submissionObservation`. It reads `result.send.accepted`, the prompt stages and provider, warnings and the prompt or mutation `requestId`. Record the original `requestId` and observed stages for a same-request retry. An ambiguous send or a send observed only through `input_accepted` may be reconciled with supported `--retry-request` and the same request ID and literal bytes. Conflicting IDs block retry. Both `input_accepted` and `turn_started` are transport observations and confer no native phase authority. On stale handles or runtime changes, rediscover and independently verify the same ownership before any input. A conflict or missing readback stops.

Qualify monitoring separately: a one-shot check must return control to the same Supervisor, be bound to the change, Driver, phase and request, be readable and retireable, and be rearmed while work is in flight. `terminal wait --for tui-idle --timeout-ms` is an observation, not by itself a qualified wake-up or proof of phase acceptance. Orca orchestration wakeups need their own same-Supervisor binding and readback. Verify native same-session approval and denial before using any human-input route. A pane state, hook or environment variable proves neither monitor nor approval qualification. If any capability is missing, permit read-only inspection and retain an explicitly selected qualified route for dispatch.

Keep the 180–360 second timeout fallback on both qualified early-wakeup routes.
An Orca `orchestration` coordinator can wake on a native worker mailbox event
for the bound request. A qualified terminal route uses the pinned
`ORCA terminal send --wait-submit` and the applicable bounded wait.
Select `terminal wait --for tui-idle --timeout-ms` only when the verified current readback
has an `agentWait` verdict with the evidence required by its Orca source and
the monitor qualifies `tui-idle` for the same bound agent.
Use `exit` only when that condition is applicable and independently qualified.
If neither condition qualifies, the adapter emits no wait command. Use the
timeout fallback. Here `ORCA` denotes the executable resolved above.
Use the installed guide and exact argument array built by the adapter.
Treat mailbox, wait and idle results as observations. Read the [private handover](handover.md) on wake,
fall back to the pane when it is missing, malformed or stale, and reconcile
live Git and GitHub before a governance action.

For a live qualification, pin the Orca, host and native client versions and demonstrate a fresh terminal launch, request acceptance, working and waiting, same-session approval and denial, wake-up and rearm, completion and stale or lost transport recovery. Distinguish Orca and native evidence; do not patch vendor hooks or treat fixtures as a live pilot. A stopped runtime is an observation, not authorization to open a GUI. Orca same-session worker interaction requires a separate worker qualification; Direct-CLI remains available.

The native Windows pilot used Orca 1.4.251 and Codex CLI 0.172.0 in a disposable terminal. It verified executable discovery, terminal launch, `input_accepted` with a request ID, same-ID receipt replay, rendered screen readback, rediscovery after a stale-handle probe, and close. A real handle rotation was outside the observed rediscovery. The pilot returned no `turn_started` observation or `agentWait` verdict. The bounded exit wait timed out and Codex ran without a native approval prompt. Keep early wake, wait success, same-session approval and denial, and real handle rotation unqualified on this route. Use read-only inspection until the required dispatch and interaction capabilities are independently qualified on the selected host and session.

## Retire Supervisor panes on rotation

Use the [Wave-Train retirement procedure](wave-train.md#retire-old-supervisor-panes)
only on an Orca route qualified for startup, exact prompt ingestion, pane
focus and close. Bind `prior_supervisor_handle` to the retiring terminal and
its native Supervisor session in the wiki workspace. After verifying the
live turn and prompt in the visible successor pane, focus it and verify focus.
Close verified stale Supervisor panes in that workspace by default. On boot
the successor uses the passed handle to close the retiring predecessor after
the same checks. A transport receipt by itself leaves cleanup pending.
Keep Driver panes, operator shells and any pane with uncertain identity or
workspace open. Neither default cleanup nor a stale handle extends qualification.

## Interactive recovery and local alerts

For [stall recovery](wave-train.md#interactive-stall-recovery), verify the owned visible AgY pane and workspace again for diagnosis and for the independent successor. Require full predecessor exit, exclusive custody and fresh live reconciliation. Qualify containment and alerts separately on the actual client.

Supply a qualified `localAlert` adapter orca with worktree ID, fresh current() observation of the dedicated Supervisor workspace and bounded synchronous run(argv) returning status zero on success. Recheck before clearing attention after the last alertable card. Patrol and tick retry the idempotent clear when none remain. Never use a Driver tab.
