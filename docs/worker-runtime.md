# Exclusive OpenSpec worker runtime

For contributed code see [exceptional evaluation](delivery-operations.md#exceptional-evaluation). The standalone `evaluate-contribution.mjs` command runs separately from `run-implementer.mjs` and shares no worker authority.

See [external AI roles and backend setup](configurable-backends.md) for explicit role settings.

For an adopting parent, use a schema 4 pair with independently pinned schema 2 role bindings and a separate Direct-CLI reviewer host. Use reviewer host schema 4 for token
or unlimited budgeting and select `versionedReviewBudget: true` in setup.
Use reviewer host schema 3 for frozen USD authority. The default route retains qualified native Codex supervision. Standalone Goal-First and exclusive execution share the bounded supervisor. Use the original qualified runtime package to read earlier frozen assignments.

## POSIX Core implementer

Linux and WSL2 can select a single qualified Codex assignment with a
`posixCore` locator and matching `posixCoreSha256` in the local grant.
Require a linked checkout, canonical hc and Python 3 pins, private Unix
socket, Linux procfs, pidfds and subreaper settlement. Keep prompts off
argv, prohibit nested multiplexers and use a separate read-only reviewer.
See [terminal adapters](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#lifecycle-watch)
for inspection, qualification and recovery limits. macOS supports inspection
only. Offline tests grant no live worker authority.

## Windows Core implementer

Select the Core route with a `windowsCore` path and SHA-256 locator in the
exclusive invocation. Bind that SHA-256 as `windowsCoreSha256` in the local
execution grant. The referenced `windows-core-implementer-qualification`
record pins the exact runtime hash, canonical linked worktree, Codex executable
and role qualification, Core executable, Core ID and version, Windows
PowerShell executable, native Python executable, and independent supervisor
identity. Core requires `hc.exe` 0.1.23 or later and native Windows PowerShell.
Retain `sandboxBackend: "elevated"` for the prequalified native Codex sandbox
that enforces restricted reads as well as workspace writes.
Keep the grant, qualification and executable inventory outside worker-owned
roots. Supervisor terminal profiles and their transport pilots grant no
exclusive implementer authority.

The Driver holds one worktree claim and one physical role reservation. The
runtime opens a dedicated background Core terminal, verifies its original
server session, terminal and physical worktree, then delivers the request
through an owner-private file. Core binds the canonical worktree and terminal
working directory to the server session as the workspace identity. Core has
no separate workspace ID. Native Codex receives the request on stdin.
Worker execution keeps nested multiplexers prohibited and uses a Windows Job
Object to settle the worker and its descendants. Native exit and a matching
sealed handoff are required before output admission. An uncertain original
attempt keeps its claim and reservation. Authorized claim release removes
the finished owned terminal by address after another ownership check.

Retain an independently authorized live pilot for the exact Core and worker
tuple. Use a disposable checkout, a synthetic request, and private evidence
covering executable pins, request custody, native exit, process-tree
quiescence, and terminal cleanup. The Core server and unrelated terminals
stay running. Routine tests use synthetic fixtures.

The standard Windows pilot with Core 0.1.23 and Codex CLI 0.172.0 verified
private request transport, Win32 Job Object quiescence and cleanup of the
owned terminal. The OS-level `codex sandbox` smoke check for that CLI refused
restricted reads until an elevated Windows sandbox backend is available.
Provision and qualify that backend separately on the host before enabling
the exclusive route. If its containment checks fail, the runtime holds the
claim and does not deliver the implementation request.

## Install and bind

1. Follow the [OpenSpec prerequisites](openspec-installation.md). Install
   complete delivery 1.34.2 and next 0.11.6 packages from the
   `openspec-development` 1.34.2 bundle and the separately selected
   orchestration 0.44.3 package from `autonomous-orchestration` 1.34.3.
   The delivery verifier recognizes the consolidated inventory and continues to
   verify historical packages against their original pins.
   Windows shell shim discovery uses trusted native Python and a Windows Job Object.
   The [Direct-CLI reviewer](claude-reviewer.md) retains separate proof, host
   authentication and qualification evidence.
   Verify [OpenSpec 2.4.2 on Node 22.20.0+](openspec-installation.md).
   Dedicated store checkouts cannot substitute for a qualified worker worktree.
   Check the exact CLI and supporting file bytes outside the workspace before
   enabling the project route. Use the normal collision, backup and fresh
   session checks when updating or removing a package.
   [Claude installation](claude-installation.md),
   [Hermes and Codex profile controls](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#profile-preparation).
2. Use Node 22+, Git, Python 3, procfs and pidfds on Linux. Use one private
   host registry under the OS account's passwd home, shared by all known
   clones and worktrees. Give the implementer dedicated private state
   and isolated HOME and XDG config. The operator pins package files,
   executable, qualification, authority and evidence outside the mutable
   checkout. The separately bound Direct-CLI reviewer uses the installed client and its
   normal authentication.
   [Role binding schema](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#worker-runtime),
   [reviewer setup](claude-reviewer.md).
3. Pin the exact package inventories, role client, version, generating
   model, provider, native route and effective settings. Select an explicit
   project-default pair or independently approved bounded override. Fresh
   reviewer sessions and actual role observations are required for each
   attempt. With matching qualification, a project can select the runtime prospectively
   with `<!-- openspec-worker-runtime: exclusive -->` in its integrated root
   contributor contract. Keep a selected run's binding and restrictions
   through recovery and corrections. A missing, expired, changed or
   unqualified binding blocks delivery.
   [Delivery runtime inputs](../skills/software-development/openspec-delivery/references/guard.md#delivery-runtime).

Codex's ordinary CLI state stays in its own `CODEX_HOME`. Use dedicated
pre-authentication and the pinned native executable with stdin transport,
`--ephemeral`, `--ignore-user-config`, `--ignore-rules` and
`--enable skip_host_skill_discovery`. The native named profile uses the
containing directories of allowed files as writable roots and separately
protects reserved paths. After settlement, delivery checks the observed changes
against the exact file allowlist before admitting outputs. The launch uses
isolated environment values and removes inherited parent, Hermes and foreign
runtime selectors, including `VIRTUAL_ENV`,
`PYTHONHOME` and `PYTHONPATH`. Preserve the native sandbox and use the
reviewer's separate disposable-packet route. Run Codex directly under its native
sandbox. Hand authentication or approval waits to the operator in the
verified original native session.

## Antigravity implementer

Set `implementer: "agy"` on the single assignment and use an independently
qualified `agy-bubblewrap-workspace-write` pair. An omitted selector uses
Codex. This route needs a linked Linux worktree, unprivileged user namespaces,
and a pinned Bubblewrap executable with user namespace, PID isolation and
capability controls. Configure a dedicated native authentication home and XDG
directory outside the mutable checkout. Keep ambient agent settings out of
the dedicated profile and checkout. The controller does not read or copy
credential contents. [Role and qualification fields](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#antigravity-implementer).

Bubblewrap exposes the exact worktree at its original path and mounts the
directories needed for edits. Native file permissions name the exact
authorized paths. The Git marker and OpenSpec planning state are protected
by mounts. Commands, URL and MCP tools are denied. The client itself uses
its native provider connection. Run `--version`, `--help` and filesystem
controls before sending product input. The original supervisor captures a
fresh conversation and checks settlement before the runtime admits the
exact-path output inventory. Execution is one turn. Re-certify any changed
executable, host, profile or containment setting through an independently
authorized live pilot. [Antigravity permissions](https://antigravity.google/docs/permissions/), [headless protocol](https://antigravity.google/docs/cli/headless/).

## Sandbox checks

Run the route's native smoke checks before product edits. Require a benign
read and denied write in read-only mode, a disposable workspace
write/read/delete in workspace-write mode, denials for protected handoff, Git
and task paths, and a synthetic credential control. Compare checkout status
before and after and prove cleanup. Antigravity's workspace-write probe uses
the actual launch mounts and a disposable control in each writable root.
Live qualification separately needs
positive and negative synthetic service connectivity and publisher denials.

For a separate Docker evaluation, use container-native absolute mount and checkout paths
and map the host UID/GID to the worker. The workbook uses the default Docker
seccomp baseline with a targeted allowance for native unprivileged user and
mount namespaces. The allowance covers `clone`, `clone3`, `mount`,
`mount_setattr`, `move_mount`, `open_tree`, `pivot_root`, `setns`,
`umount`, `umount2` and `unshare`. Keep the container unprivileged,
drop all capabilities and enable no new privileges with
`--cap-drop=ALL` and `--security-opt=no-new-privileges:true`. This is a host-specific
probe input. If native namespace creation, UID ownership or binary resolution
fails, check that the container uses the intended seccomp file and native
mount paths, or use a Linux host whose native containment can be verified.
Privileged, unconfined and unsandboxed routes are unsupported.

## Run, inspect and recover

`/openspec-next inspect` reads the resolved change, workspace, original
attempt and delivery status. A project-authorized `/openspec-next` or
`/openspec-delivery <full-name>` also requires exact approval and a separate
bounded local execution grant. It preserves restrictions such as no commits
or a named group. The applicable review authorization binds the exact export,
configuration, upper cost and output. A verified adopting parent can select
bounded automatic independent reviews. An external diagnostic or retry needs
separate permission. Branch publication and closeout require a named finish
grant. [Review and finish configuration](openspec-review-configuration.md).

Use the pinned CLI with protected assignment and hash inputs.
[Implementer command](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#packaged-implementer-command).

| Action | Effect |
| --- | --- |
| `--runtime-identity`, `--inspect` | Read the runtime inventory or positively identified original attempt. |
| `--run` | Check authority and checkout admission, reserve the role slot, publish the claim and launch record together, and run the authorized foreground attempt. |
| `--recover` | Read the same process or finish sealing its original settlement. The prompt is sent once. |
| `--cancel` | Request the verified original supervisor to stop its process tree. |
| `--release-slot`, `--release-claim` | Retire the exact owned record after verified settlement, fallout and applicable release authority. |

Retain the request, native report, launch, lifecycle, bounded stdout/stderr,
claim identity, settlement and sealed result. Treat heartbeat or pane
observations as advisory. Reconcile an interrupted or late result through
the original claim, process birth and native session. Unknown ownership or a
surviving writer blocks replacement and advancement. Keep the original
evidence, even after settlement and release. Use the same pair for an eligible
successor, retain elapsed time and correction history, and verify the fresh
session at handover. A verified native turn cap can allow one same-action
continuation under retained budget and authority. Where the integrated policy
has adopted the new requirements, Goal-First defaults to 30 minutes subject to
the pinned host setting and tighter held limits. One productive supervisor
timeout can lead to a fresh attempt after sealed checkout progress, original
process settlement and slot release are verified. The assignment retains its
wall-clock and correction usage. See the [timeout evidence contract](../skills/autonomous-ai-agents/autonomous-implementation-review/references/terminal-adapters.md#goal-first-supervisor-timeout).

The selected sub-worker makes the scoped edits. Delivery checks sealed output
scope before the Driver prepares the exact candidate. The Driver alone owns
task ticks and logical local commits.
The sealed execution grant governs local commit authority, task eligibility and
budgets. If commits are restricted, keep the restriction and stop where an
exact candidate cannot be produced. Verify executable gates and fresh
independent review on the exact SHA. Task-Guided unlocks the next eligible native group
only after accepted predecessor evidence. Goal-First evaluates the single
approved local outcome through the same evidence. Correct a confirmed
in-scope finding within retained budgets and repeat exact-SHA verification.
Every review needs a sealed session binding. If recording accepted native
progress changes the SHA, bind a fresh reviewer session to the same qualified
configuration and new candidate under a separate single-run grant.
[Delegated review session binding](../skills/software-development/openspec-delivery/references/guard.md#configured-exclusive-worker-runtime).
Stale or missing evidence, invalid coverage, a wider correction or exhausted
authority leaves the result pending or blocked.

## Windows Herdr Core profiles

The release-train Supervisor can run bounded native Windows agents in an
approved linked worktree or an isolated scratch checkout. Use the regular
profile for worktree-bound agent interaction. Use the test profile for
separate Core session, checkout, records/cache and client homes. The
Supervisor retains private transport and cleanup evidence. Its profile
does not authorize an exclusive implementer assignment or replace the
native phase receiver and Driver checkpoint.
[Core profile runbook and qualification matrix](../skills/delivery-operations/release-train-supervisor/references/herdr.md#windows-core-agent-profiles).

## Repository role selection

- The external role setup and pilot disposition contract lives in `docs/configurable-backends.md`. Setup writes only confirmed external files. Preserve original approved legacy pins and require separate live qualification for explicit pilots.
- Orchestration owns exclusive implementer containment and settlement. Codex remains the default. An explicit `agy` assignment requires the exact linked worktree, host-bound live qualification, one worker and a fresh conversation. The Driver owns Git and task writes.
- POSIX Core workers need Linux qualification and settlement.
- Native Windows Core exclusive implementation requires its own live Core and Codex qualification, exact linked worktree, original terminal readback, private request transport and Windows Job settlement. Supervisor transport evidence grants no implementer authority.

## Orchestration module ownership

The Supervisor authenticates the operator decision and serializes each
[charter amendment](../skills/software-development/openspec-delivery/references/delivery-policy.md#one-charter-amendment).
The portable core checks history and the Direct-CLI verifier replays the
sealed packet. Delivery checks integrated policy and live acceptance.

| Path | Owns |
| --- | --- |
| `autonomous-implementation-review/SKILL.md` | Bounded implementation, review, and verification loop. |
| `autonomous-implementation-review/references/worker-handoff.md` | Client-neutral outcome, approach-review, review-record continuity and candidate-review procedure. |
| `autonomous-implementation-review/scripts/orchestration-core.mjs` | Pure packet and retained-observation checks; no launch, progress writes or authority authentication. |
| `autonomous-implementation-review/scripts/review-schemas.mjs` and `scripts/review-stream-audit.mjs` | Pure reservation, packet retry, request, prompt and export path checks, native stream audits and compatible telemetry exports. Keep both in the runtime digest. |
| `autonomous-implementation-review/scripts/worker-handoff.mjs` and `references/worker-handoff.md#artifact-first-worker-handoff` | Portable strict request/result schemas, adapter-only local publication, complete retained-artifact admission, and compatible exports for sealed I/O and Git snapshots. |
| `autonomous-implementation-review/scripts/terminal-adapters.mjs`, `references/terminal-adapters.md` and `references/terminal-adapters.md#profile-preparation` | Candidate qualification checks, terminal worker adapters (`hermes`, `claude-code`, `codex`, `grok-build`), role/model bindings, non-argv transport, process supervision, same-session interaction exposure, bootstrap-exception expiry, Hermes profile preparation and legacy-route retirement. |
| `autonomous-implementation-review/scripts/review-dispatch.mjs` | [Standalone advisory reviews](claude-reviewer.md#advisory-dispatch) with fresh read-only clients and external JSON. Never supplies sealed receipts. |
| `autonomous-implementation-review/scripts/review-candidate.mjs`, its direct review helpers, and `references/worker-handoff.md#direct-cli-candidate-and-approach-review` | Direct-CLI review, ordered second opinions, optional post-review cross-critique, exact host admission, candidate and charter-v1 exports, native process settlement, private authentication, bounded compatibility probes and sealed proof replay. |
| `autonomous-implementation-review/scripts/run-implementer.mjs`, its `implementer-*.mjs`, `implementer-supervisor.py` and `worker-runtime-policy.mjs` helpers, and `references/terminal-adapters.md#packaged-implementer-command` and `references/terminal-adapters.md#worker-runtime` | Exclusive Linux runtime, host assignment and physical slot ownership, pinned role pairs, native Codex and Antigravity preflight, durable supervision and original handover recovery. Worker runtime policy also checks review grants. |
| `autonomous-implementation-review/scripts/worker-handoff.mjs` and `scripts/bounded-worker.py` in that package | Shared bounded process-tree supervision and stream capture. |
| `autonomous-implementation-review/scripts/review-inputs.mjs` | Verified Git roots and bounded Git reads. Direct adapters classify native diagnostics. Worker handoff owns sealed file I/O. The direct supervisor owns snapshot caching, batch validation and task normalization. |
| `autonomous-implementation-review/scripts/run-implementer.mjs` | Pure planning corrections, packet and report evidence, local fix checks, Git inventory, manifest and usage parsers, request and export validation, parent review checks and replay summaries. Preserve the original module exports and load the worker runtime only on invocation. |
| `autonomous-implementation-review/scripts/herdr_panes.py` | Read-only overview and fail-closed validation of supplied operator selection against fresh pane JSON. |
| `autonomous-implementation-review/scripts/herdr_lifecycle_watch.mjs` | Passive output-based Herdr lifecycle watcher, read-only inspection and arming gate; never sends pane input. |
| `autonomous-implementation-review/scripts/herdr-pane-state.mjs` | Live-composer/footer parser, executor observation, terminal qualification records and role resolution. |
| `autonomous-implementation-review/references/terminal-adapters.md#environment-passthrough` | Profile-scoped Hermes child-environment configuration for Herdr context. |
| `autonomous-implementation-review/references/terminal-adapters.md#herdr` | Prequalified Herdr same-session human-input fallback, read-only pane inspection, and retired `herdr-pane-dispatch` boundary. |
| `autonomous-implementation-review/references/terminal-adapters.md#lifecycle-watch` | Passive watcher arming, outcomes, and operator-only recovery. |
| `autonomous-implementation-review/references/terminal-adapters.md#openspec` | OpenSpec change and task-group boundary. No second task list and no distributed lock. |
| `autonomous-implementation-review/references/terminal-adapters.md#claude-code-host` | Retired `code-tab-phase-roles` redirect to the standalone `claude-code` terminal adapter. |

## Shared delivery and review interfaces

- Keep the shared Direct-CLI settings, discovery and setup modules identical across the delivery and orchestration packages. Orchestration owns launch, receipt replay under the integrated proof level and supervision. Delivery owns phase admission and proof provenance through protected finish.
- Keep external role configuration, discovery, version policy and setup modules byte-identical across delivery and orchestration packages.
- `autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md` owns client-neutral outcome, permitted-writer correction and review procedures; `references/worker-handoff.md#artifact-first-worker-handoff` owns artifact-first admission and adapter-only publication; `references/terminal-adapters.md` and `references/terminal-adapters.md#profile-preparation` own qualified terminal adapters (`hermes`, `claude-code`, `codex`, `grok-build`), operator role/client/model configuration and bindings, non-argv transport, process supervision, same-session interaction and legacy-route retirement. Delivery owns policy/contract-alignment/continuation gates. Core checks do not qualify adapters or retire legacy routes; replacement readiness precedes retirement.
- The two independently installable delivery and orchestration packages ship matching portable planning inventory, low-touch policy, and harness result contracts. Delivery owns planning and protected finish admission. Orchestration owns contained review preflight, durable spend and private runtime diagnostics.
- Orchestration derives token admission and packet feasibility from retained phase authority and the verified integrated parent. Preparation leaves ledger reservations to the admitted review launch.
- Orchestration owns original process settlement, scoped timeout-progress evidence, packet scheduling and signed spend extensions within integrated ceilings. Delivery owns successor admission, chapter-level finish credit custody and PR-fix lineage through receipt replay, including the verified checkbox-child edge. Keep the two packages' runtime inventories synchronized for exact pin verification.

The shared `operator-recovery.mjs` evaluates private evidence and phase counters.
Delivery's `recovery-custody.mjs` checks integrated policy, first-candidate ancestry, frozen inputs and publication holds.
Keep the helper in both runtime inventories. A conditional approval binds direct
local work only. See [operator recovery](openspec-operator-runbook.md#operator-recovery).
