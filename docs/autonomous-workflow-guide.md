# Run a bounded autonomous Wave-Train

A Wave-Train lets a Supervisor coordinate several approved OpenSpec changes
and start another wave within a finite, revocable grant. Zero-touch means
routine reversible choices within that grant can proceed without another
prompt. Governance decisions, phase authority and protected integration still
have their own checks. Start with the [Day 1 guide](getting-started.md) if you
haven't registered a project and shipped a change yet.

## Start the train

1. Verify the vault and product repository's reciprocal ignored pointers, the
   clean primary checkouts and the project's adoption of Wave-Train. Bind one
   private records directory outside the checkouts.
2. Select a qualified terminal route and agree on the wave count, expiry,
   wall-hour cap, pause file and whether eligible operational improvements
   may be promoted. The explicit short entrypoint defaults to three waves,
   six wall hours and operational auto-promotion. A plain Supervisor resume
   uses manual wave selection. Check the applicable phase grants separately.
3. Use the entrypoint for your client. For Codex, invoke
   `$release-train-supervisor wave-train <project>`. For the Claude marketplace
   bundle, use `/delivery-operations:release-train-supervisor wave-train <project>`.
   The command requests bounded coordination under the adopter's rules.
   [Wave-Train startup contract](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#short-entry-startup)

## Follow one complete wave

```mermaid
flowchart TD
  N["Next briefs"] --> O["Overlap checks and wave plan"]
  O --> C["Verified grant and exclusive wave claim"]
  C --> D["Parallel Drivers in isolated worktrees"]
  D --> G["Local gates and exact-candidate review"]
  G --> R["Ordered protected merges under Refinery"]
  R --> A["Archive, receipts and acceptance readback"]
  A --> W["Wave recap and retrospective"]
  W --> Q{"Successor checks pass?"}
  Q -->|Yes| S["Fresh foreground Supervisor"]
  S --> O
  Q -->|Stop| H["Retain evidence and reconcile"]
```

1. **Select candidates.** From the vault, replace `PROJECT` with its exact
   project key and `CHANGE_ID` with a full brief ID from `briefs/next/`.

   ```sh
   node scripts/wiki.mjs overlap-check --project PROJECT CHANGE_ID --json
   node scripts/wiki.mjs wave-plan --project PROJECT --emit-handover
   ```

   Read the proposed set, its dependencies and any overlap. Add `--online` to
   `overlap-check` only with authority to inspect remote PRs. Pending remote
   evidence stays pending. For example, two guides can proceed together when
   their scopes are disjoint, or when the adopter has an explicit approved
   companion-file rule for the shared index. Sequence changes that depend on
   each other. Treat the planner handover as advisory until the Supervisor
   verifies live state and exclusively claims the wave.
2. **Dispatch in parallel.** Give each change a linked worktree, branch, Driver
   and private phase brief. Bind the exact worktree, revision, request, session,
   deadline and phase authority. Arm a monitor and confirm native acceptance.
   Read the private handover on wake and reconcile any missing or unexpected
   result before retrying. Each Driver owns OpenSpec progress and Git for
   its change. [Driver safeguards](../skills/delivery-operations/release-train-supervisor/references/driver-safeguards.md)
3. **Gate and review.** Each Driver runs the adopting project's executable
   checks. In this repository,
   `npm run check:candidate -- --base origin/main --json` runs the
   [candidate self-gate](../scripts/check-candidate.mjs) for package and byte
   limits, archive projection and other local structural checks. Run the
   affected tests and remaining project gates as well. Bind independent
   read-only review to the exact committed candidate and its evidence. A valid
   Driver handover can report local verification while review is pending.
4. **Publish in order.** Under protected finish authority, the Refinery
   serializes integration per Git origin. Verify the predecessor's merge,
   rebase the next unpublished branch on freshly verified `origin/main`,
   reconcile approved shared files, and renew gates and independent review
   at the new head. Check the live publication triggers and required hosted
   checks before the applicable action. Hold the Refinery claim until the
   exact integrated main head and its CI are verified.
   [Refinery checklist](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#serialized-repository-integration)
5. **Archive and accept.** After at least two eligible protected implementation
   merges, and with separate closure authority, assign one closure Driver.
   Prepare one `openspec/**`-only closure PR with the verified archives,
   applicable spec promotions and factual receipts. Require closure gates,
   fresh independent read-only review and required hosted checks. Read back
   the merge and each archive and receipt before explicitly closing authorized
   issues or recording acceptance. A one-member wave uses single-change finish.
   [Batched closure contract](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#ordered-publication-and-batched-closure)
6. **Run the retrospective and audit.** Answer all seven questions after every
   wave. What set the critical path? What caused avoidable round trips? Where
   did tokens or context cost time? What unexpected behavior needs a guard?
   Which limits came close? Which human interruptions were avoidable under
   existing authority? What should move up, combine or drop?

   ```sh
   node scripts/wiki.mjs wave-recap --project PROJECT --evidence-root ABSOLUTE_RECORDS_DIR --wave-record RELATIVE_WAVE_JSON
   ```

   Use retained closed-wave verification and friction evidence. The
   Friction Miner is read-only by default. Use `--write-recap` or
   `--write-briefs` only with corresponding wiki write authority. Record
   governance observations as human-required. Operational hints remain
   advisory until verified and authorized for promotion.
   [Retrospective and measured ROI](../skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md)
7. **Rotate at 0% carried context.** Check remaining authority, pause,
   budgets, safety, previous settlement and recap. Claim the successor
   exclusively and transfer only the verified private handover to a new
   foreground Supervisor session. The successor reads back the current Git
   and claim state, session and handover identity. Preserve the predecessor
   until the successor has ingested the exact handover and focus is verified.
   [Fresh-session rotation](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#rotate-with-fresh-context)

## Orca

Explicitly select [Orca](https://orca.dev/) and pin the executable, host and
native client. From the Supervisor package, use
`node scripts/orca-driver-adapter.mjs resolve` for read-only discovery. In the
examples `ORCA` stands for the resolved executable. Consult its installed
`skills get orchestration` and `skills get orca-cli` guides. Verify worktree,
session, literal request, wakeup, rearm and cleanup on that combination.
[Packaged Orca adapter contract](../skills/delivery-operations/release-train-supervisor/references/orca.md)

### Mode A — Native Orca orchestration

Orca can create or use an implicit orchestration context when the installed
host supports it. Read back the resulting Run before relying on custody.
The repository's `orchestrationStartFor` builder requires the exact Run
bound to the worktree, grant and journal. On that qualified route, a fresh
Driver launch uses the existing linked worktree and a short literal pointer
via `--spec`. Keep the pointer at most 500 characters and store the full
request in private off-Git `phase-brief.md`. Bind the request hash and identity
before launch. Placeholders below represent verified private bindings.

```text
ORCA orchestration worker-start --run RUN --worktree "path:WORKTREE" --keep-open --agent AGENT --spec "Read the authorized phase brief at PRIVATE_PHASE_BRIEF" --json
ORCA orchestration send --run RUN --to TERMINAL --dispatch-id DISPATCH --subject SUBJECT --body BODY --json
ORCA orchestration reply --id MESSAGE --run RUN --body BODY --json
```

Use the mailbox to wake the same Supervisor on bound `question`,
`worker_done` or `escalation` events. Reply to a question using its original
message ID. Treat completion and escalation as prompts to check the private
handover and live session. Inspect an uncertain or lost dispatch before any
retry. For an authorized stop, confirm
`ORCA orchestration worker-stop --dispatch DISPATCH` in the installed
recovery reference and reconcile that exact worker's settlement. An unknown
stop outcome requires further readback before replacing the worker.
Qualify mailbox delivery and same-Supervisor wakeup separately.
[Orca orchestration guide](https://github.com/stablyai/orca/blob/main/skill-guides/orchestration.md)

### Mode B — orca-cli terminal host

Use the terminal adapter when its launch, submission and monitoring are
qualified for the bound native client. Start a fresh Driver with the qualified
`ORCA agent launch --agent AGENT --worktree WORKTREE --surface terminal --prompt SHORT_REQUEST --json`
form. For a later authorized turn, check the rendered screen before submitting
the bound request to that terminal.

```text
ORCA terminal read --terminal TERMINAL --screen --json
ORCA terminal send --terminal TERMINAL --text SHORT_REQUEST --enter --wait-submit 10 --json
ORCA terminal wait --terminal TERMINAL --for tui-idle --timeout-ms 180000 --json
```

Use the idle wait only with verified `agentWait` evidence and a qualified
condition for that agent. Keep a separate 180–360 second fallback check on
either route. Bind any supported retry to the original request ID and literal
bytes. Input acceptance or a rendered idle screen is transport evidence.
Read back native phase acceptance and the Driver checkpoint separately.
The Windows Orca 1.4.251 and Codex 0.172.0 pilot verified literal input
acceptance, receipt replay, screen readback and close. Its bounded exit wait
timed out. That pilot leaves early wakeup and same-session approval and denial
unqualified. [Native Windows pilot record](../skills/delivery-operations/release-train-supervisor/references/orca.md)

### Visible Supervisor rotation and permission modes

After qualifying startup, ingestion, focus and close against your installed
`ORCA skills get orca-cli` guide, open the successor in a new visible pane in
the verified wiki workspace (for example via Orca's upstream `terminal create`,
`terminal split`, `terminal set-pane-title`, and `terminal switch` subcommands;
confirm exact option spellings in your installed `ORCA skills get orca-cli`
guide and [orca.md](../skills/delivery-operations/release-train-supervisor/references/orca.md)
before automating them). Request foreground focus as part of the authorized
rotation.

Verify the fresh native turn, exact handover ingestion and focus. Pass the
verified predecessor handle as `prior_supervisor_handle`. The successor
closes that stale Supervisor pane by default after repeating the checks, or
confirms it is already gone. Use exact handles, preserve active Driver panes
and operator shells, and keep the predecessor open when rotation evidence is
uncertain. [Orca terminal CLI](https://github.com/stablyai/orca/blob/main/skill-guides/orca-cli.md)

Client help may call bypass or auto-approval settings “YOLO.” These are
upstream CLI forms. The Supervisor's qualified launch contract governs
actual commands, and its Codex argument guard rejects bypass flags.

| Client | Upstream flag |
| --- | --- |
| Antigravity | `agy --dangerously-skip-permissions` ([CLI reference](https://antigravity.google/docs/cli/reference/)) |
| Codex | `codex --dangerously-bypass-approvals-and-sandbox` ([CLI reference](https://developers.openai.com/codex/cli/reference/)) |
| Claude Code | `claude --dangerously-skip-permissions` ([CLI reference](https://code.claude.com/docs/en/cli-reference)) |
| Grok Build | `grok --always-approve` ([CLI documentation](https://github.com/xai-org/grok-build/blob/main/crates/codegen/xai-grok-shell/README.md)) |

### Dormant heartbeat scheduling

Run the read-only heartbeat from the vault. Set `RECORDS_ROOT` to the verified
private directory in the scheduler or replace it with that absolute path.

```sh
node scripts/wiki.mjs heartbeat --records-root "$RECORDS_ROOT" --all-projects --json
```

Parse schema version 1. Leave `noop` dormant, surface `halt`, and treat
`dispatch` as a recommendation to recheck the grant and claim the wave.
For Orca AutomationService, schedule a `--precheck /absolute/heartbeat-dispatch`
wrapper that exits zero only for a valid dispatch. Manual Run Now bypasses
the precheck. For cron, systemd or Windows Task Scheduler, use the absolute
Node executable, vault script and records binding in the scheduled job.
Invalid output or command failure stops the launch path.
[Scheduler wiring](delivery-operations.md#optional-scheduling)

## Herdr

Choose [Herdr](https://herdr.dev/) explicitly. Standalone Herdr and Herdr
Desktop's Core have separate servers and state. When comparing Orca and Herdr
concurrently, use separate Git clones and separate wiki checkouts, with
isolated `RECORDS_ROOT` and `CACHE_ROOT` for each pair. The delivery runtime's
overrides are `OPENSPEC_DELIVERY_RECORDS_ROOT` and
`OPENSPEC_DELIVERY_CACHE_ROOT`. Never point both runtimes at the same clone
or wiki checkout. [Local records layout](openspec-operator-runbook.md#records-and-scratch-retention)

### POSIX standalone Herdr

For Herdr 0.9.5+ installations, confirm these forms in the installed CLI
help and qualify the exact build and native client. Bind the foreground
agent and pane to the enrolled worktree, then inspect and arm a bounded wait.

```sh
herdr agent get "$target"
herdr agent wait "$target" --timeout 180000
herdr pane get "$pane_id"
herdr pane read "$pane_id" --source recent-unwrapped --lines 40
```

The wait is in milliseconds. Use early wakeup only on a qualified foreground
agent. Keep a separate 180–360 second fallback, using 180–240 seconds for
short phases and 300–360 seconds for implementation or multi-packet review.
Verify native acceptance and rearm while work remains active. Direct a
qualified `herdr agent prompt` to the bound agent when relaying an authorized
short trigger. Inspect all panes and confirm exact syntax in the installed
Herdr CLI help before closing a verified stale Supervisor-only tab (such as
`herdr tab close`); use the exact pane-handle retirement route in
[herdr.md](../skills/delivery-operations/release-train-supervisor/references/herdr.md)
whenever other panes share the tab.
[Herdr agent automation](https://herdr.dev/tui/docs/agent-automation/)

### Native Windows Herdr Core

Select `hc.exe` and verify the Core attachment. From PowerShell, confirm
version and discovery before sending any input. The following uses an
already authorized disposable echo pilot in the verified cwd.

```powershell
hc.exe --version
hc.exe server status
hc.exe ls
hc.exe get $terminalAddress --json
hc.exe read $terminalAddress --lines 40
```

Arm `hc.exe wait <address> --output <marker> --timeout <seconds> --json` before
the expected output. From the qualified caller, send the inert probe with
`hc.exe send $terminalAddress $trigger --json`. Set `$trigger` to an inert
command for the disposable echo fixture. Keep it a literal single
line at most 500 characters. Inspect the same address after wake. To settle
the owned pilot run, use `hc.exe kill` then `hc.exe rm` on that address and
verify absence. Preserve unrelated terminals and the Core server.

For the qualified Core profile, start `codex --no-daemon` in the exact linked
worktree. Attach only the verified handover directory if Codex needs a
writable root through `--add-dir`. On Windows that flag supplements the
client sandbox configuration. Verify the native canonical path, its private
NTFS ACL and the caller's permitted access independently. The profile checks
directory ownership and access rules and restricts attachment to the approved
handover root. Core transport qualification and native Codex phase acceptance
have separate evidence. Standalone Windows retains read-only inspection where
its launch or waits lack proof.
[Core profile and qualification](../skills/delivery-operations/release-train-supervisor/references/herdr.md#windows-core-agent-profiles)

## Portable worktrees and lifecycle hooks

Choose one owner for each worktree. The adopting repository can use
[`scripts/worktree-lifecycle.mjs`](../scripts/worktree-lifecycle.mjs) to
`create` and `retire` linked worktrees and invoke a configured `hook`.
From the primary checkout, use approved `PRIMARY`, `LINKED`, `BRANCH` and
`HOOKS_JSON` bindings. The examples create a worktree and run its opt-in
setup, run the pre-turn hook, and retire an eligible owned worktree after
the applicable cleanup grant and checks.

```text
node scripts/worktree-lifecycle.mjs create --repo PRIMARY --worktree LINKED --branch BRANCH --run-hooks --hooks-file HOOKS_JSON
node scripts/worktree-lifecycle.mjs hook --repo PRIMARY --worktree LINKED --stage before_run --hooks-file HOOKS_JSON
node scripts/worktree-lifecycle.mjs retire --repo PRIMARY --worktree LINKED --branch BRANCH --run-hooks --hooks-file HOOKS_JSON
```

| Hook | When it runs |
| --- | --- |
| `after_create` | After creation and dependency preparation. |
| `before_run` | Before submitting the authorized Driver turn. Verify setup readiness. |
| `after_run` | After the turn. Use the same hook command with this stage to collect bounded results. |
| `before_remove` | Before eligible worktree removal. Stop on preservation or teardown failure. |

Use `--hook-adapter native|cursor|claude|codex` with an explicit file.
Native schemaVersion 1 is the default. The runner never discovers vendor
files. Supply one direct executable and separate arguments per stage.
Each invocation freezes its configuration. Capture `hooksDigest` from
`create --json` and pass `--hooks-digest <64-hex-sha256>` with the same
adapter on later calls to reject changed bytes before execution.

Hooks default to `observe` and leave stdout uninterpreted. Declaring
`annotate`, `require_confirmation` or `deny` in `allowedEffects` enables
tightening-only JSON verdicts on stdout (16 KiB maximum), optionally on a
final `WORKTREE_HOOK_VERDICT {"effect":"deny"}` line. Denial and confirmation
stop the CLI. Missing or unparseable output preserves the base decision
unless `strict: true` requires a verdict. Invalid verdicts, oversized output
and execution failures always stop the stage. Relative policy paths and
targets resolve against the worktree.

The runner can share primary `node_modules` through a junction on Windows.
Keep that target verified and keep writes to shared dependencies out of
parallel turns. Choose an isolated copy where the task needs independent
dependencies. With Herdr and Worktrunk, a background `post-start` setup must
record successful readiness for `before_run`. Bind the blocking
`pre-remove` callback to the actual cleanup route. Review the hook JSON or
Worktrunk configuration before enabling commands.
[Workspace and hook mapping](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md#adapter-mapping)

## Stop controls and public issue intake

- **Pause or revoke.** Place `wave-train.pause` at the grant's verified
  location. Reconcile any active Drivers and check the same grant, budgets and
  live safety before a continuation. Expired, exhausted or revoked authority,
  failed CI, security findings, drift and unresolved custody stop the train.
- **Decision Cards.** The first card for a change uses distinct codes from
  `A1`–`A4`. Read the exact choice and change back before acting. A verified
  proceed choice clears the governance gate. A phase still needs its own
  authority. Preserve the current checkpoint while a decision is pending.
  [Decision bridge contract](../skills/delivery-operations/release-train-supervisor/references/wave-train.md#async-governance-decisions)
- **Budgets and circuit breakers.** Check rolling project budgets and failure
  records before admission. A circuited project remains excluded under its
  configured policy. Set `roi_floor` in `PROJECT.md` to a fraction greater than
  zero and at most one for measured improvement, with 0.1 as the default.
  Observe trends using
  `node scripts/wiki.mjs portfolio-digest --all-projects --period weekly`
  from the vault. A promoted improvement still needs comparable measurement,
  regression gates and an authorized keep-or-revert decision.

For public GitHub intake, an adopting project can define the following
manual two-stage policy. The bundled wiki planner reads eligible briefs and
existing evidence. This intake policy requires a separate operator-owned
approval check before promotion.

1. **Quarantine in `briefs/later/`.** Treat a public issue body and comments
   as untrusted input. Extract an inert summary with its source issue identity.
   Leave it in Later while a maintainer verifies the request, intended scope
   and dependencies. Keep review and local records in the agreed custody.
2. **Verify and promote to `briefs/next/`.** In an adopter that defines
   `trusted_approvers` and recognizes `wave:approved` or `/wave-approve`,
   verify the approving actor against the pinned allowlist and bind approval
   to the issue identity and hash of the exact reviewed body. Check that the
   body still matches before moving the brief. If it changed or issuer
   identity is unclear, hold the brief for renewed approval. After an
   authorized lane move, run the ordinary overlap, grant and phase checks
   before dispatch.

Use the [operations guide](delivery-operations.md) for lane custody, exact
publication checks and recovery.
