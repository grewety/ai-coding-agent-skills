# Herdr observation example

## Core wave dispatch

Use `node <supervisor-package>/scripts/herdr-core-launch.mjs --wave-launch <request.json> --dry-run --json` by default for approved multi-slot launches. For one or more live recipients substitute `--batch-grant`. Supply an absolute canonical request outside Git in a private directory. Use mode 0700 for directories and 0600 for files or owner-only Windows ACLs. The preview checks shape and rendered length without running commands. Windows ACLs and all live checks remain pending. Only remove `--dry-run` after independent confirmation of the exact request digest and phase grants.

A synthetic launch request follows. Replace all example identities and paths. Supply one ordered entry per change, with no arbitrary arguments.

```json
{
  "schema_version": 1,
  "project": "demo",
  "wave_id": "wave-7",
  "repository": "/example/product",
  "records_root": "/example/private",
  "slots": [{
    "change_id": "demo-00000000000000000000000000",
    "phase": "phase1",
    "base": "0000000000000000000000000000000000000000",
    "destination": "/example/trees/demo-00000000000000000000000000",
    "agent": "codex",
    "branch": "change/demo-00000000000000000000000000",
    "brief": "/example/private/changes/demo-00000000000000000000000000/phase1-instructions.md"
  }]
}
```

For `--batch-grant`, reuse the original `wave_id` from each slot’s `launch.json`. A mismatch puts the batch on hold with reason `custody`. Replace `branch` and `brief` with `decision`, `checkpoint` and `session`, the absolute paths to `operator-decision.json`, `driver-handover.json` and `launch.json` in the direct per-change records directory. See [decision publication](handover.md#supervisor-decision) and [wave accounting](wave-train.md#core-wave-accounting).

### Host qualification

Set `HERDR_SUPERVISOR_VAULT` independently to the verified vault and bind repository and records roots in its ignored `_meta/local.md`. Pin an independently qualified read-only project adapter with `HERDR_SUPERVISOR_READER` (absolute Node script) and `HERDR_SUPERVISOR_READER_SHA256`. Never derive these values from a request or brief. The host supplies project-specific live observations. Without that integration leave execution on hold. Qualify each OS and interactive agent separately before use.

The reader receives `--read-only` and one JSON query on stdin. Reply on stdout with a JSON object echoing the fresh `nonce` with current UTC `observed_at` and `verified: true` only after successful live checks. No request can choose a command. Keep diagnostics private.

- For `operation: admission`, resolve the independently confirmed selection by `project`, `wave_id`, `digest` and `launch`. Bind `request_sha256`, `profile_sha256` for PROJECT.md, `repository`, `origin`, optional override `space`, UTC `issued_at` and `expires_at`. Verify `confirmed`, `ready`, `claim`, `leases`, `all_pr_pages_reconciled`, `inventory_complete` and `paused: false`. Launches also require `history_complete` for the whole project. Refresh all open PR pages, active Now inventory, claims and pause controls on every call.
- Return project and claim participation as `wave_train` and `claim_wave_train`. For bounded projects verify `grant_sha256`, `grant_id`, `deadline`, `auto_promote`, `auto_approve`, `grant_current` and any `extension_receipt`. Launches also require `route_separated` and `dedicated`. For recovery verify `recovery`, a distinct `recovery_reference` and `reconciled`.
- Key `slots` by change ID. Verify each `change_id`, `phase`, `base`, `head`, `destination`, `agent`, `qualified`, `ready_text`, `literal_limit`, `brief_sha256`, `scope_paths`, `initial` or `checkpoint_verified`, `reference`, `authorized`, `revoked`, `issued_at` and `expires_at` from independent sealed phase records. Require `phase_verified` and `authority_sha256`. Bind any direct per-change grant and planning continuation with `phase_sha256` and `continuation_sha256`. Verify their custody separately and reject conflicting or revoked authority. Run trusted overlap-check against every Now peer. For each peer key in `overlap` bind `peer_sha256`, `primary_disjoint`, `result: pass` and the `shared` list allowed by project `parallel_companions`.
- Launch observations also verify `instructions_sha256`, `unoccupied`, `promoted`, `retired_attempts`, `intake` and `openspec_mode`. For decisions supply verified [checkpoint observations](handover.md#supervisor-decision).
- For `operation: native-input`, check the bound terminal and native session for the exact submitted text after the intent time. Echo `attempt`, `line_sha256` and `request_sha256` with terminal ID `session`, UTC `observed_at` and status `delivered`. Report `pending-exact-draft` only for that literal unsent draft. This permits one Enter after another live check.

Launches require a clean worktree at the authorized revision and the exact integrated base. After one idle launch, poll read-only Core inventory, foreground and screen for up to ten seconds. The independent reader must pin `ready_text` to a distinctive idle composer footer qualified for that slot’s agent and version (one line, up to 120 characters). Qualify `HERDR_SUPERVISOR_READER` only if `ready_text` stays unchanged while the unsent single-line draft is visible in the composer. Both modes require that exact final nonblank line after stripping terminal styling and surrounding whitespace. Check the active prompt for dialogs before sending. For `pending-exact-draft`, require the same footer during recheck and again after native draft verification immediately before Enter. Empty, unknown, trust, permission and confirmation screens block input. Never answer a trust prompt automatically. Hold on timeout or changed identity before sending the pointer.

Results contain ordered indexes, lengths, outcome codes and monitor obligations. Each held slot has a fixed `reason_code`. Inspect the private grant and checkpoint for `authority`, wave starts and retirement for `history`, and worktree or terminal identity for `custody`. For `startup` check the idle agent and trust prompt. For `delivery` reconcile native input before taking any action. Invalid slots use `invalid-request`. Keep paths, transcripts and exception text private.

`invalid-request` and `admission-held` stop before dispatch. For `dispatch-held`, preserve completed, held and unattempted slots. Reconcile private attempts, Core inventory, native session and checkpoint before separately authorized recovery. Never replay a send. Arm and verify one bounded monitor in the same turn per affected request, including uncertain delivery.

## Visible Core Driver logs

For a separately authorized `codex exec` Driver in a visible Herdr Core
pane, stream output live with `bash -o pipefail -c 'codex exec ... 2>&1 | tee <log>'`.
Substitute verified, safely quoted arguments and a fresh Supervisor-owned
private log outside Git before launch. Set `umask 077`, restrict pane access
and check the pipeline exit status so a Driver or logging failure stops
advancement. Keep the direct interactive launch route below for dispatch.

## Quiet Driver launches

From the approved Driver worktree on a verified Core attachment, use
`node <supervisor-package>/scripts/herdr-core-launch.mjs -- codex` on POSIX or Windows.
Select `claude` or `agy` for those qualified interactive routes. This starts one
background Driver and prints its verified address and space. It requires dispatch
authority. Send the private brief only after confirming agent startup and custody.

The helper accepts only the bare names `codex`, `claude` and `agy`. It rejects
`HERDR_ENV=1` and checks `hc server status --json` before caller lookup and
again before dispatch, even with an override. On Windows it resolves `hc.exe`
from PATH outside the current worktree. It reads `hc get "$HC_TERMINAL_ID" --json`
and builds `hc run --bg --no-parent --no-notify --label "herdr.space=<space_id>"`.
It adds `--label "ovis.workspace=<name>"` only for a matching verified caller
space and always adds `--label "attempt=<uuid>"` before `--`. Supply an
authorized `--space <id>` before `--` to override placement. Without a verified
space or valid override, stop before launch.

If the launch is uncertain, find the reported `attempt=<uuid>` in
`hc ls --json` and reconcile before retrying. Use `hc get <handle> --json`
to confirm the live address, attempt and `labels["herdr.space"]`. A mismatch
or `first_message.sent: false` blocks further input and automatic retries.

The helper leaves the terminal running. The Windows lifecycle may remove a
terminal only after proving ownership again and retaining its binding.
Launch Codex with
`codex --no-daemon -c tui.notifications=false`, Claude with `claude`, and
Antigravity with `agy` on their qualified interactive routes. Keep the TUI
in the Core PTY so it can be watched and steered from the agents sidebar.
Pass the short private brief pointer by the qualified initial prompt or
literal send route. Keep shell wrappers and output redirection out of
interactive launches. Reserve plain or exec runs for headless read-only
review or bounded diagnostics.

On POSIX standalone Herdr, use `herdr tab create --no-focus` with the verified Driver cwd.
Focus control alone leaves sound and toast settings unchanged. In a separate
Driver configuration mute agent sounds under `[ui.sound.agents]` and disable
toasts under `[ui.toast]`. Verify the installed settings and test a background
turn stop for silence and unchanged focus. Keep the Supervisor unmuted for
numbered governance Decision Cards requiring input. If settings would affect
both sessions, require an isolated Driver instance or stop.

## Core space and startup

Select `hc` for a verified Herdr Core attachment (Core 0.1.23 or later).
Standalone Herdr uses the separate `herdr` client and its own socket.
Use explicit selection when both runtimes are present. On POSIX read the
verified caller using `hc get "$HC_TERMINAL_ID" --json`. On PowerShell use
`hc.exe get $env:HC_TERMINAL_ID --json`. Pass
`--label "herdr.space=<space_id>"` for the resolved space before the child
argv and `--label "ovis.workspace=<name>"` when the selected space matches
the caller's space and its workspace label is present. Use `--space <id>`
for a rotation override or the `space` field in a Windows regular request.
Leave `herdr.tab` and `herdr.seen` on the caller. Without a caller space or override,
only rotation and non-direct runs such as plain read-only reviews retain native placement. When a
present caller fails verification, stop unless an explicit space override
and verified attachment permit launch with only the override label.

Use `hc get <handle> --json` to confirm the exact owned terminal and its
`labels["herdr.space"]` placement. Live terminals expose `foreground.name`,
`foreground.argv`, `status.app`, and `status.state` when detected. Compare
the process and app identity with the expected agent and use top-level
`argv` to identify the launched executable. Finished terminals may have
null `foreground` and `status`, so use top-level `argv` for their identity.
The `agent` field appears on `hc ls --json` rows.

Check `first_message.sent` on the `hc run --json` receipt and defensively
on `hc get` if present. Use bounded `hc wait` and `hc read` to observe the
turn. For Core rotation, use matching screen output as active-turn proof
only when status is absent. A shell, failed first message, mismatched
space, or uncertain startup keeps the predecessor available. Reconcile
the returned handle before retrying an uncertain launch.

## Framework feedback handoff

For a [validated relay batch](self-improvement-loop.md#relay-framework-findings),
recheck the [private binding and notification grant](wave-train.md#upstream-framework-feedback).
Only with notification authority, use fresh `hc ls --json` results matching
`skills_herdr_match` in the verified upstream space. Exclude finished panes
and uncertain identities. Prefer a unique live `sup-*` Supervisor over Drivers.
Only if no Supervisor qualifies, consider a single live Driver explicitly
covered by the grant. Never hardcode or reuse a terminal address.

Verify the selected live identity and space with `hc get <handle> --json`
immediately before sending. Use one concise `hc send` for the batch.
List only newly created vault-relative brief paths. Include the `wiki-check --strict`
result and the status “uncommitted, awaiting upstream custody”. Send no
execution instructions. Resume the local Wave-Train immediately without
polling or waiting for acknowledgement.

If unauthorized, offline, rotating, ambiguous or uncertain after sending,
record unnotified paths, the reason and the same uncommitted custody status
in the wave record. Continue locally without retrying or blocking on a pane.

For intake in a linked vault worktree, the handoff and the unnotified record
may include a non-private worktree label or branch name alongside the relative
paths. This helps the upstream Supervisor locate uncommitted briefs from the
primary checkout. Never include machine-local absolute paths or usernames.

## Host verification

Use an operator-approved Herdr instance on the intended host for read-only observation. Confirm these CLI and server forms with local help and a controlled fixture. Qualify the terminal adapter and the one-shot scheduler independently before dispatch.

## Native Windows PowerShell

Select the Herdr runtime explicitly. Herdr Desktop uses Core (`hc.exe`) over
the Windows named pipe `\\.\pipe\herdr-core-<user>-default.sock`. Treat
`HC_SCOPE`, `HC_TERMINAL_ID` and `HC_TERMINAL_SOCKET` as discovery hints.
Standalone uses `herdr.exe`, `HERDR_ENV=1` and its own attachment, normally
`%APPDATA%\herdr\herdr.sock` or the explicit `HERDR_SOCKET_PATH`. Resolve
Windows executables through native `Path` and `PATHEXT`. Use an absolute
`HERDR_BIN_PATH` to select a trusted standalone executable. A
`server_not_running` response requires a verified standalone attachment or
an explicit Core selection. Stop on ambiguous runtime or terminal bindings.

The bounded native pilot on PowerShell 7.6.10 and Core 0.1.23 verified
status and discovery, launch in the intended cwd, literal text delivery,
bounded wait and readback, checkpoint reconciliation and owned-terminal
cleanup. Verify the exact installed versions and attachment before relying
on this path. Retain the qualified client/server version, Core ID, terminal
address, creation timestamp, PID and worktree from launch readback for later
inspection. Retain the worktree filesystem identity at launch as the
decimal device and directory file ID (`dev:ino` from Node's bigint
`statSync`). Inside Core,
launch Codex with `--no-daemon`.

```powershell
hc.exe --version
hc.exe server status
hc.exe ls
# After approved launch and readback of its exact terminal address and cwd:
hc.exe get $terminalAddress --json
hc.exe read $terminalAddress --lines 40
# For a disposable echo program, send an inert transport probe once.
$trigger = 'pilot echo $literal USD 0.00'
hc.exe send $terminalAddress $trigger --json
```

Keep the trigger on one line, at most 500 characters. Single quotes preserve
literal dollar signs and spelled-out USD caps. Double embedded single quotes.
If double quotes are required, use PowerShell backtick escaping for literal
dollar signs. Read structured stdout and keep stderr separate, including
profile diagnostics. Use `pwsh -NoProfile` for controlled script execution.
Use private environment input for approved credentials, secure its storage
outside tracked files, and check Windows OpenSSH Agent with
`Get-Service ssh-agent` and `ssh-add -l` when SSH is required.

Deliver real phase decisions through the independently qualified native
receiver that verifies the retained Driver session, change and request ID
when accepting input. Terminal-address observations alone carry no phase
delivery authority.

For a separately authorized disposable pilot, use `hc.exe run --bg --name
<unique-name> --cwd <scratch> --no-parent --no-notify -- pwsh -NoProfile -File <script>`
with private scratch under `$env:TEMP` or Windows local state. Establish
readiness in the exact cwd before prompting. Arm
`hc.exe wait <address> --output <marker> --timeout <seconds> --json` before
the expected output, then verify the exact terminal with `get` and `read`.
On a missed wake, use bounded PowerShell readback and the verified one-shot
monitor. Keep the Driver checkpoint authoritative. An uncertain launch
or delivery requires read-only reconciliation before considering retry.
Use `hc.exe kill` then `hc.exe rm` on the owned pilot terminal only. Keep the
operator's Core service and unrelated terminals running.

Standalone Windows launch, integration, and native agent waits remain
unqualified. With a verified independent attachment, inspect using
`herdr.exe pane get $paneId` and `herdr.exe pane read $paneId`. For future
qualification use the installed CLI's help for `tab create --cwd ... --no-focus`,
`pane run`, `pane send-text`, `pane send-keys`, and `agent wait --timeout`.
PowerShell sets process environment with `$env:HERDR_AGENT = '<kind>'`;
use `Start-Sleep -Seconds 2` only within a bounded, authorized monitor.
Keep the read-only fallback until the exact runtime and native client
prove the requested operation.

## Windows Core agent profiles

Run the packaged controller from native PowerShell 7 with Node 22+, Git and
the qualified native `hc.exe` on PATH. The caller verifies the exact operator
grant, approved worktree or source commit, client and Core ID before invoking
the runner. Use a private JSON request and a canonical, owner-private evidence
directory outside the working checkout.

```powershell
node scripts/herdr-windows-run.mjs --request $requestFile
```

Provide `adapter` as `core`, an explicit `profile`, `coreId` from the
verified Core status, `agent`, `head`, `authority`, `evidenceRoot`, and
`timeoutSeconds` from 10 to 600. Supply exactly one of `prompt` or
`promptFile`. The bound transport sends at most 500 characters of literal text.
For multiline or longer regular literal prompts, supply the verified `change`
and `requestId`. Set `OPENSPEC_DELIVERY_RECORDS_ROOT` and provision its
ACL-protected `changes/<change-id>` subdirectory before launch. The bound
plain child accepts the same short pointer and reads the brief into agent stdin.
A longer instruction can be read from a private file under the evidence root.
The controller copies it into the owned attempt directory and retains the
file until settlement. Plain agents receive the file bytes on standard input.
Other routes receive a short file pointer. Choose a unique
`completion` marker that does not occur in the prompt or file pointer.
For literal input, tell the agent how to assemble the marker. For example,
ask it to print `HERDR-SMOKE-` followed by the sum of 18 and 25 on its own line,
and set `completion` to `HERDR-SMOKE-43`. This lets the receipt distinguish the
agent's answer from the terminal echo of the literal prompt. Put a marker
that must be supplied verbatim in a private instruction file.

- Use `regular` with `worktree` set to the canonical operator-approved linked
  worktree and `head` set to its exact revision. The attached Core uses the
  operator-approved environment and installed client profile. The controller
  checks the linked Git registration and HEAD, creates a named background
  terminal, and preserves the worktree and approved state. The interactive
  agent runs directly and needs a client-specific `readyText`. For an
  authorized headless read-only review, provide `route: "plain"` with
  `readOnly: true` for the bounded Claude print or Codex exec route. Optional `agentVersion`
  checks the full native version string. Optional `args` are literal approved
  client arguments. Integrated and other interactive regular runs require
  `requireHandover: true`. The controller sends a private request pointer
  containing the original instruction, attempt, head and handover path.
  At completion, have the independently authorized receiver atomically record
  `attempt`, `head` and `state: "completed"` at that path. For integrated
  Codex with explicit `grantHandoverWrite: true`, provide
  the authorized, ACL-protected `handoverWriteRoot` outside the private config
  and records roots. The controller adds only the new attempt directory under
  that root and retains it for readback. A transcript marker
  alone cannot settle the run. Use a scoped invocation trust setting where
  the pinned client supports it. A folder trust or approval prompt requires operator
  disposition before agent input. If Core leaves the intended request as a
  visible draft, first verify the exact owned terminal, idle state and draft
  contents. Submit that existing draft once with `hc keys <address> enter`.
  Reconcile ambiguous output without repeating the prompt.
- Use `test` with a canonical local Git `source`, exact `head`, and a
  short owner-private `scratchRoot` outside the source. Git copies the checkout
  without local hardlinks and the test creates its own Core session, client
  homes, delivery records and cache. Use `probe: "echo"` or
  `probe: "timeout"` to exercise transport and teardown without inference
  or credentials. The selected Codex or Claude binary is version-checked
  under the isolated environment. The timeout probe deliberately returns a
  failed attempt and must report successful cleanup in its evidence.
  Authenticated test runs require an explicit plain route and a separately provisioned test-only credential
  file. The supported staging locations under `evidenceRoot` are
  `test-auth/codex/auth.json` and `test-auth/claude/.credentials.json`.
  The caller checks that the file belongs to a dedicated test identity.
  Personal profiles and credential files are outside test setup. Never
  use them to populate these locations.

The controller correlates Core ID, terminal address, creation timestamp,
PID and directory identity before input, readback and cleanup. An idle signal
alone never completes an attempt. The controller captures a private transcript
and binds completion to an attempt-specific marker and plain-client exit
or the requested regular handover. On an uncertain launch it inspects the
original name and ownership marker. On uncertain teardown it retains scratch
and reports the failure. Only the exact controller-started scratch Core can
be stopped, after the terminal inventory is empty. The ambient Core and
unrelated terminals stay up.

### Windows Core qualification matrix

These pilot observations use native Windows build 26300, PowerShell 7.6.10,
and Core 0.1.23. Verify the direct regular launch and its space readback on
the exact host before relying on them for live dispatch.

| Profile | Native route | Observed qualification |
|---|---|---|
| Regular | Codex 0.172.0 with `--no-daemon` | The pilot verified literal input, linked worktree custody, a matched TUI handover, bounded exec exit evidence and cleanup. |
| Regular | Claude Code 2.1.337 | Bounded plain-terminal request, completion, evidence and cleanup verified. |
| Test | Codex 0.172.0 echo and Claude Code 2.1.337 timeout probes | Scratch Core, checkout, empty client homes, delivery roots, literal input, bounded observation and teardown verified. Authenticated model turns remain unqualified until independently exercised with dedicated test-only credentials. |
| Regular or test | Antigravity, Grok and Hermes | Unqualified. Any regular launch is an explicitly scoped qualification attempt. |
| Either | Standalone Windows Herdr | Interactive routes remain unavailable. Read-only inspection requires separate attachment proof. |

The existing Driver checkpoint and receiver remain authoritative for phase
progress. Direct integration with the exclusive implementer runtime is outside
the Supervisor runner.

## Observe the existing Driver

```sh
herdr workspace list
herdr pane list
herdr agent list
```

Select the pane ID from verified records and correlate it with the current inventory. Inspect that pane without sending input.

```sh
herdr pane get "$pane_id"
herdr pane process-info --pane "$pane_id"
herdr pane read "$pane_id" --source recent-unwrapped --lines 40
```

Treat pane output and process metadata as observations. Workspace, pane and agent names can outlive an attempt or be reused. Use fresh native adapter evidence to establish runtime identity and cwd. Reconcile an active or uncertain Driver before considering a launch or relay.

## Verify the adapter and deliver the phase request

1. Verify the dedicated worktree's canonical root, registered branch and HEAD against the expected change and phase. Verify the exact plan or candidate, the applicable phase grant and its restrictions, budget and deadline, and any separate host or authentication authority. Bind the request ID and exact request bytes to that worktree, change, phase and grant in approved private evidence.
2. Prepare the qualified terminal adapter for the authorized native launch or resume. Preserve argument boundaries with a structured argument list and the installed client's verified forms. Use a verified native session ID for resume and the client's new-session form for a fresh Driver. Prepare the phase request as literal data for the adapter's qualified private transport, such as a documented stdin or request-file route. Keep shell evaluation and sensitive request data out of launch arguments.
3. When SSH is required, use the operator's already approved host-local agent or session launcher. Verify the expected agent from the intended session, for example with an approved local `ssh-add -l` read, and keep the output private. Keep verification local to the existing socket. Avoid starting an extra agent, sourcing pointer files or passing private material in arguments. Stop if the required setup cannot be verified.
4. Use the adapter to launch or resume the Driver and seal the actual live native session, its process identity, observed runtime cwd and explicitly bound request transport. Immediately before delivery, recheck the registered worktree, branch and HEAD. Verify that the Driver is ready in that worktree, the live session and transport still match the seal, and the current grant authorizes the exact request. Require the transport to enforce the same binding when it accepts the request, including if delivery occurs during launch. Submit once using that bound transport. Stop at any mismatch, missing readback or unavailable session-bound route.

If the Driver enters a native human-input wait, use its qualified native decision surface. A Herdr fallback is limited to an independently qualified, documented human-input route bound to that exact waiting session. Verify the same session and the applicable decision authority before exposing it for human input. Keep phase requests on the adapter's bound request transport.

## Reconcile delivery and monitor

Arm and read back the verified one-shot or equivalent in-session monitor from the main playbook in the same turn as launch or unblock, including uncertain startup or delivery. Bind the check to the original Driver and request and keep at most one outstanding check. Rearm while work is active under the held authority.

Confirm acceptance and actual phase using native evidence tied to the same session and exact request. A transport acknowledgment, pane output or status change alone leaves delivery unproven. If startup or delivery is uncertain, treat the original Driver as potentially active and inspect the same session, request and relevant repository evidence. Retry only when positive evidence shows the action did not take effect, the original request cannot still run, and the same grant still permits retry.

For a qualified foreground Driver, verify `herdr agent get` and integration status, relay the literal short decision trigger with `herdr agent prompt`, and use `herdr agent wait <target> --timeout <milliseconds>` for early wakeup. Keep a separate 180–360 second bounded fallback check (180–240 seconds for short phases, 300–360 seconds for implementation or multi-packet review). Unrecognized panes and detached jobs still use the timer. Verify request and phase on wake. For an unexpected idle or native input wait, inspect the pane and any `default_known_agent_idle_fallback` observation before relaying input.

Read the [private handover](handover.md) first on wakeup, fall back to the pane for missing, invalid or stale records, and reconcile live Git and GitHub before a governance action. See the [Herdr agent automation](https://herdr.dev/tui/docs/agent-automation/) and [CLI reference](https://herdr.dev/tui/docs/cli-reference/) for supported host forms.

## Local-CLI Trust-Boundary Filter

Use this triage with any qualified adapter. Read the pinned verifier's
declared trust model and trace the finding through its actual inputs, checks
and evidence custody. A local verifier that can accept changed evidence under
the original digest has an integrity defect. A request for independent remote
attestation may assume a trust service outside the declared local model.
Check each concrete claim against the local boundary before proposing a
disposition.

Preserve the finding, evidence and reasoning. Route any required disposition
through the adopting project's existing review authority. Have the authorized
Driver repair genuine logic, integrity or custody defects with regression
coverage, then reverify and obtain the applicable independent disposition.
A trust-model objection gives no clearance for a concrete defect.

## Retire finished Drivers

Keep a finished Driver session (hc, Herdr or Orca) alive only while its change is active in review, E2E or awaiting fixes that can reuse its history. Once the change is integrated on `main`, pushed and verified, and its worktree deleted, the Supervisor **MUST** immediately retire any remaining finished Driver session.

Verify the separate retirement grant, ownership, space and exact terminal identity first. For a finished Driver whose Core process is still running, use `hc kill <addr>`, confirm exit, then remove the retired terminal with `hc rm <addr>`. If the process already exited, use only `hc rm <addr>`. Core has no stop subcommand.

Use the qualified Herdr or Orca equivalent where applicable. Orca stop may already have closed the terminal. Check for absence before acting again and verify removal afterward. Report missing authority, uncertain identity or failed cleanup immediately. Supervisor rotation is separate.

## Retire Supervisor panes on rotation

Core rotation uses `session-rotation.mjs rotate --adapter herdr-core` and
`hc run --outlive-parent`. The successor must be independent of the calling
terminal and demonstrate a working status or matching live turn output before
the caller receives permission to retire. Automatic cleanup rechecks the
exact wiki root, Supervisor custody and resolved space with `hc ls` and
`hc get`. With no resolved space, only verified unlabeled stale Supervisors
are eligible. Use `hc kill` for a verified stale terminal whose process is
still live and `hc rm` once it is finished. Keep the caller, successor,
active Drivers and unrelated terminals. The caller retires itself after
receiving the verified rotation result.

On standalone Herdr, follow the [Wave-Train retirement procedure](wave-train.md#retire-old-supervisor-panes)
on the selected qualified route. Bind `prior_supervisor_handle` to the
retiring pane, verified wiki workspace and native Supervisor session. Verify
live turn startup and exact prompt ingestion in the visible successor pane,
then focus it and read back focus before closing anything. By default close
only verified stale Supervisor panes in that workspace. On boot the successor
uses the passed handle to close the retiring predecessor after verifying the
bindings. Preserve active Driver panes, unrelated operator shells and panes
with missing identity or workspace evidence. Keep the predecessor open
whenever successor startup, ingestion or focus is uncertain.

## Plan for a second PR-fix review packet

If an eligible targeted PR-fix delta review might need a second packet, ask
for up to two packets in the original scoped grant, within the applicable cap.
Bind the grant to the exact approved fix scope, reviewed ancestor, ordered
fix range and final head under the adopting review and finish rules. Verify
packet feasibility offline and reserve the full cost of the admitted packet
set before provider contact. A second planned packet covers spillover within
that scope. A retry requires separate authority.

Require independent coverage of the complete postimage, zero unresolved or
waived findings and passing final-head gates. Preserve the verified lineage
and separate finish authority. If the scope, cap or proof cannot admit the
targeted review, stop that route and use the applicable full exact-candidate
review procedure once authorized.

### Tick containment

A tick host using Core must bind the approved hc executable, server, space, attempt, launch and terminal to the recorded owner. Revalidate that binding immediately before hc kill. Independently prove terminal and descendant exit, including processes that changed session. Retain the slot and escalate if proof is incomplete. Never use a terminal label alone as kill authority.

## Interactive recovery and local alerts

For [stall recovery](wave-train.md#interactive-stall-recovery), independently verify Core ownership, resolved space, live AgY turn, first message and outlive-parent for each new visible pane. A released idle pane still requires full process exit before replacement. Preserve the caller and unrelated terminals.

Inject a locally qualified Herdr Desktop callback through `localAlert` with adapter herdr and qualified true. The bounded synchronous deliver callback receives cardId, gateType and option letter only. Require an explicit delivered true result. Missing or failed delivery leaves the Decision Card pending. Never infer Desktop support from Core flags or an offline fixture.
