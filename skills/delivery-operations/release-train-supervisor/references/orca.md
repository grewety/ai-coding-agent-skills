# Orca Driver adapter

Select Orca explicitly. `ORCA_CLI_COMMAND`, `ORCA_DEV_REPO_ROOT`, terminal names and hooks are discovery hints, not authority or proof of ownership. Resolve once with `node scripts/orca-driver-adapter.mjs resolve` from the package, then read the installed executable's `skills get orca-cli` and `skills get orchestration` guides. The resolver uses the command override, then the development executable, then `orca-ide` on Linux and `orca` on other hosts. It rejects the Linux screen reader. Do not start a graphical application merely to perform discovery.

The helper exports `resolveOrca`, `lookupExecutable`, `admitAction`, `rediscover`, `commandFor` and `submissionObservation`. It constructs literal argument arrays but does not execute them, maintain a journal or authenticate observations. Its command-line interface performs discovery only. Keep the executable, request text, session and journal in approved private evidence; never print request-bearing argument arrays. The Supervisor verifies the observations, persists the request before a send and executes only under the held phase grant. Do not use shell evaluation or select Herdr automatically.

Bind the exact runtime, worktree, terminal, native session, Driver, change, phase and request. Before launch verify independently that no matching Driver exists and bind the selected agent to the authority and qualification. Before launch, send or retry, bind the SHA-256 of the literal request to both the authority and the durable journal. Before sending, independently read back the current binding, native session, authority and durable request state. On a nonzero, rejected or ambiguous send, retain the original operation ID and reconcile the same request using supported `--retry-request`; never submit a new request merely because the result is uncertain. An accepted transport result is not native evidence of the exact request entering its intended phase. On stale handles or runtime changes, rediscover and independently verify the same ownership before any input. A conflict or missing readback stops.

Qualify monitoring separately: a one-shot check must return control to the same Supervisor, be bound to the change, Driver, phase and request, be readable and retireable, and be rearmed while work is in flight. `terminal wait --for tui-idle --timeout-ms` is an observation, not by itself a qualified wake-up or proof of phase acceptance. Orca orchestration wakeups need their own same-Supervisor binding and readback. Verify native same-session approval and denial before using any human-input route. A pane state, hook or environment variable proves neither monitor nor approval qualification. If any capability is missing, permit read-only inspection and retain an explicitly selected qualified route for dispatch.

Keep the 180–360 second timeout fallback on both qualified early-wakeup routes.
An Orca `orchestration` coordinator can wake on a native worker mailbox event
for the bound request. A qualified terminal route uses the pinned
`ORCA terminal send --wait-submit` and a bounded
`ORCA terminal wait --for tui-idle --timeout-ms` observation. Here `ORCA`
denotes the executable resolved above. Use the installed guide and exact
argument array built by the adapter. Treat mailbox content and idle as
untrusted observations. Read the [private handover](handover.md) on wake,
fall back to the pane when it is missing, malformed or stale, and reconcile
live Git and GitHub before a governance action.

For a live qualification, pin the Orca, host and native client versions and demonstrate a fresh terminal launch, request acceptance, working and waiting, same-session approval and denial, wake-up and rearm, completion and stale or lost transport recovery. Distinguish Orca and native evidence; do not patch vendor hooks or treat fixtures as a live pilot. A stopped runtime is an observation, not authorization to open a GUI. Orca same-session worker interaction requires a separate worker qualification; Direct-CLI remains available.
