# Standalone orchestration

Check [environment preparation](environment-preparation.md) before attempting a launch.

## Operator controls

### Run the autonomous implementation-review goal

Use `autonomous-implementation-review` from the orchestrator session, not an
executor pane. It coordinates implementation and review for one authorized
OpenSpec task group. It does not replace OpenSpec artifacts or create a second
progress tracker.
Role execution uses an explicitly selected qualified terminal adapter
(`hermes`, `claude-code`, `codex`, `grok-build`) under
`skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md`.
Legacy requests for operator-selected Herdr pane dispatch (`herdr-pane-dispatch`)
or `code-tab-phase-roles` stop at `resolveLegacyRouteRequest` with
`status: "retired-route"`, without fallback or `.claude/agents` edits (`HERDR_ENV`
does not select a role transport; Herdr remains available as the prequalified
same-session human-input fallback).

For a project that explicitly adopts the short-invocation policy, the operator
sends the host-native next or delivery invocation to advance the approved local
outcome or Task-Guided group. The bounded grant includes setup, bootstrap,
Driver-owned task updates and previewed local commits; an explicitly selected sub-worker does not write Git or task progress. Operator restrictions
persist and inspect is read-only.

| Host | Inspect | Continue | Local delivery |
| --- | --- | --- | --- |
| Codex CLI or IDE | `$openspec-next inspect pin-note` | `$openspec-next pin-note` | `$openspec-delivery pin-note` |
| Hermes CLI | `/openspec-next inspect pin-note` | `/openspec-next pin-note` | `/openspec-delivery pin-note` |
| Claude Code direct skill | `/openspec-next inspect pin-note` | `/openspec-next pin-note` | `/openspec-delivery pin-note` |
| Claude Code enabled marketplace plugin | `/openspec-development:openspec-next inspect pin-note` | `/openspec-development:openspec-next pin-note` | `/openspec-development:openspec-delivery pin-note` |

After the exact candidate passes readiness, the delivery skill's `finish <name>`
verb separately authorizes the protected PR and verified receipt, archive, issue
closure and clean-worktree retirement. Declared local UI gates use loopback
try-out and accessible-name checks. External tests, tunnels, app triggers
and PR deploy previews require separately held authority. The runbook
describes exact standing $0 matches, event-bound bundled finish credits and
the permitted identical-SHA CI retry. [Authority and finish examples](openspec-operator-runbook.md#finish-and-recover).

For later plans whose integrated parent selects `propose-to-freeze`, the
short workflow can display a frozen approval card and record `approve` or
`approve and run` against it. Use the Next-Step Footer to inspect the
retained decision or reopen its checkpoint in a fresh session.
[Short operator checkpoints](openspec-workflow.md#short-operator-checkpoints).

For a persisted Hermes goal, the optional short form is below. Displaying the
template grants no authority.
Hermes' `/goal draft` expands the request into a persisted completion contract
and immediately starts it:

```text
/goal draft /openspec-delivery <name>
```

The agent loads delivery, the configured role-loop skill and selected artifacts before
dispatching. Use `/goal show` to inspect the drafted contract. Pause or clear it
if it materially misstates the change.

The operator decides when and where to send the goal. After submission,
the authorized Driver edits directly in the isolated checkout after checking
the integrated-parent policy and its local grant. An explicitly assigned
terminal sub-worker uses the qualified adapter and publishes a sealed attempt
handoff. The independent reviewer uses a fresh read-only session. Git and
native task progress stay with the Driver. A displayed goal grants no execution
authority.

#### Configure and verify qualified terminal adapters

For a project that selects the exclusive runtime, use its separate
[role, sandbox and recovery procedure](worker-runtime.md). Adapter
qualification applies to the exact tested route. An unavailable exclusive
pair blocks the assignment.

See [`references/terminal-adapters.md`](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md)
for the complete adapter inventory and executable JSON examples:

- **Supported clients and selectors:** `hermes` (`>=0.23.0 <1.0.0`, `--profile <verified-profile> chat --query-file <-|prompt.md> --oneshot --format stream-json --pass-session-id --in <workspace> -t <file|file,terminal>`, profile keys `model.default`, `model.provider`, `display.busy_input_mode = queue`, declarative frontmatter `autonomous_ai_agents.implementer` / `autonomous_ai_agents.reviewer`), `claude-code` (`>=2.1.273 <3.0.0`, `--print --output-format json --session-id <session> --permission-mode <plan|manual> --tools <...> --disallowed-tools <...>` with `stdin`), `codex` (`>=0.167.0 <1.0.0`, `exec - -C <workspace> -s <read-only|workspace-write> --json -o <captureDir>/last-message.txt` with `stdin`), and `grok-build` (`>=1.0.89 <2.0.0`, `--prompt-file <captureDir>/prompt.md --cwd <workspace> -s <session> --no-subagents --no-leader --output-format json --permission-mode <plan|default> --disallowed-tools <...>`). Workers run with scratch `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`; external-client model/provider selection is verified via caller-supplied `effectiveReadback` in `resolveRoleConfiguration` rather than injected into `preparePromptTransport` argv. `opencode`, `kilo-modern`, `kilo-legacy`, `pi`, and chat-only `grok-bot` remain explicit unsupported candidates.
- **Precedence, effective verification, and changing/removing selections:** `resolveRoleConfiguration` applies `per-run-override` > `project-default` > `client-default` within project restrictions (`allowedClients`, `allowedProviders`, `allowedModels`, `requireDistinctModels`), requires positive `effectiveReadback` (`verified: true`, `credentialsRead: false`, `aliasOnly: false`, `entitlementOnly: false`, `globalDefaultsModified: false`), and supports one-client sequential (same or different model) or mixed-client execution in distinct fresh sessions. Change a selection with a new `perRunOverride`; remove it by clearing `perRunOverride` or retiring the disposable role profile/scratch config root without modifying persistent global settings.
- **Native CLI default, interaction exposure, and artifact handoffs:** Native CLI execution is default (`native-cli` qualification requires no Herdr); Herdr is mandatory only as the bound `herdr-fallback` when unavoidable operator input cannot use native exposure (orchestrator-created fresh pane without per-pane approval or setup, verified prior-process termination before resume, and state preservation on unavailable routes). Adapters write sealed `request.md` (`0400`), `report.md`, `native.txt`, `stderr.log`, `exit.txt`, `lifecycle.jsonl`, and atomic `result.json` (`0400` in a `0700` attempt directory, plus `<scratchRoot>/transport/` for `stdout.log`, `stderr.log`, and `exit.txt`) outside the checkout; lifecycle completion never implies delivery acceptance, and invalid or incomplete artifacts throw in `readHandoff` (not admitted; preserving the `0700` attempt directory and any sealed `0400` files inside it as evidence) and recover only via a new `predecessor` (`predecessorAttemptId`)-linked attempt directory.

Publication, a pull request, and merge need separate authorization. The
[SDLC](openspec-workflow.md) owns that boundary. A pull request documents
review of the frozen candidate. It is not the task list.

#### Start bounded standalone work

For work that is not an OpenSpec change, use `/goal draft <concise objective>`.
State any required verification and constraints in that objective. Do not create
a profile-local continuation document. If the adopting project requires a durable
artifact, use only its documented repository-tracked location.

#### What persists across sessions and machines

- `openspec/changes/<name>/tasks.md` is the sole mutable task authority for the
  selected change. The Driver is the only writer. An explicitly selected sub-worker does not edit it.
- A GitHub issue or pull request, when the operator asked for one, is a
  documentation or review record. It is not another plan.
- Scratch logs, patches, and agent reports are temporary evidence only. They are
  never required to resume work.

#### Fresh-session busy-input protection

When the `hermes` terminal adapter is used, Hermes role profiles are prepared
offline via `references/terminal-adapters.md#profile-preparation` (`hermes --profile <name> config set display.busy_input_mode queue`
and `verifyHermesProfilePreparation` two-process readbacks) rather than injecting
live `/new`, `/busy queue`, `/model`, or `/status` commands into a pane. Queue
mode keeps any later operator message as the next turn instead of redirecting
active work.

#### Stop an execution deliberately

Stopping is an explicit operator decision. The operator sends `/goal pause` in
the orchestrator session; the orchestrator does not dispatch another packet.
To stop a running terminal worker, the adapter terminates the exact owned
process tree only after immediate identity readback (`handleWorkerStopOrViolation`),
never by injecting `/stop` into an executor pane or scraping live pane state.
In an interactive Hermes session, `/stop` is not an immediate foreground-turn
interrupt. Do not use `ctrl+c` as an undocumented substitute.

Do not use `/loop` for implementation and review: it replays a fixed prompt on
a cadence and lacks `/goal`'s outcome, verification, constraint, boundary, and
stop-condition contract. It can therefore re-fire stale work after a verified
checkpoint. Reserve `/loop` for bounded external polling, such as CI status.
Use `/goal pause`, `/goal resume`, and `/goal clear` to control the objective;
add a newly discovered acceptance criterion with `/subgoal <criterion>`.

Hermes automatically compresses the orchestrator context at its configured
threshold (50% by default). Goal state persists independently of the active
transcript, but `/goal resume` is not a context reset. To compact earlier, the
operator—not the running agent—must enter these commands in the orchestrator
session:

**Operator commands, not an agent response:**

```text
/goal pause
/compress here 2
/context
/goal resume
```

An agent printing a slash command does not execute it in its own session. Keep
the selected change's `tasks.md` current so automatic compression and a
later fresh session have grounded task state without replaying full logs or
diffs.
