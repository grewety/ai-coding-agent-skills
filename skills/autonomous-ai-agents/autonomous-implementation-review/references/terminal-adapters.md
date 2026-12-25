# Qualified terminal worker adapters

Use `scripts/terminal-adapters.mjs` (re-exported by `scripts/orchestration-core.mjs`)
with [worker-handoff.md](worker-handoff.md) and [artifact-first handoff](worker-handoff.md#artifact-first-worker-handoff).
Every worker runs as a supervised native terminal process in the assigned
dedicated worktree. Neither `delegate_task` nor client-native subagents execute
an implementation or review role, and workers must not start `tmux`, `screen`,
`zellij`, `orca`, or another multiplexer.

An existing Orca environment does not alter this worker boundary. Direct-CLI
workers remain available under their existing qualification. Orca same-session
worker interaction requires its own verified native process, identity,
read-only and human-input qualification before it can be advertised or selected.
Orca Driver supervision qualification does not qualify a worker route.

## Candidate qualification and replacement readiness

`CANDIDATE_RECORDS` and `qualifyCandidateAdapter(probe)` record the exact
versioned probe outcome for every candidate in the design:

| Candidate | Status | Version range | Non-argv transport | Roles | Notes |
| --- | --- | --- | --- | --- | --- |
| `hermes` | `qualified` (`supported: true`) | `>=0.23.0 <1.0.0` | `--query-file <path>` or `--query-file -` (`stdin`) | `implementer`, `reviewer`, `approach-reviewer` | Explicit `--profile` + `--in <workspace>`; enables [terminal-adapters.md#profile-preparation](terminal-adapters.md#profile-preparation). |
| `claude-code` | `qualified` (`supported: true`) | `>=2.1.273 <3.0.0` | `--print` with `stdin` | `implementer`, `reviewer`, `approach-reviewer` | Standalone CLI (`--session-id`, `--permission-mode`, `--tools`, `--disallowed-tools`); excludes `--bg` auto-respawn; retires `code-tab-phase-roles`. |
| `codex` | `qualified` (`supported: true`) | `>=0.167.0 <1.0.0` | `codex exec -` (`stdin`) | `implementer`, `reviewer`, `approach-reviewer` | `-C <workspace>`, `-s read-only` or `workspace-write`, `--json`, `-o <captureDir>/last-message.txt`. |
| `grok-build` | `qualified` (`supported: true`) | `>=1.0.89 <2.0.0` | `--prompt-file <path>` | `implementer`, `reviewer`, `approach-reviewer` | `--cwd <workspace>`, `-s <id>`, `--no-subagents`, `--no-leader`, `--permission-mode plan` or `default`, `--disallowed-tools`. |
| `opencode` | `unsupported` (`supported: false`) | `null` | none | none | Uninstalled in probe environment; fail-closed. |
| `kilo-modern` | `unsupported` (`supported: false`) | `null` | none | none | `.kilo` modern route evaluated independently of `kilo-legacy`; uninstalled. |
| `kilo-legacy` | `unsupported` (`supported: false`) | `null` | none | none | `.kilocode` legacy route evaluated independently of `kilo-modern`; uninstalled. |
| `pi` | `unsupported` (`supported: false`) | `null` | none | none | `.pi/agent` route uninstalled in probe environment; fail-closed. |
| `grok-bot` | `unsupported` (`supported: false`) | `null` | none | none | Chat-only surface / imported settings without local CLI execution or session control. |

`replacementReadiness({ records })` requires a qualification or unsupported
record for every design candidate and at least one qualified adapter supporting
both `implementer` and fresh read-only `reviewer` before retiring legacy routes.
Operational readiness or binary presence alone never qualifies a client.

## Prospective bounded bootstrap exception

`bootstrapSupervisorDecision` enforces the design's one-time task-3.1 bootstrap
exception:

- Admits only `task === "3.1"` (`implementer` or fresh read-only `reviewer`)
  under fresh plan review, exact-plan approval and a separate task-3 execution
  reference, with an orchestrator-owned supervisor independent of candidate code
  (`independentOfCandidateCode: true`, `usesCandidateCode: false`).
- Preserves the non-waived floor: immutable request SHA-256, explicit
  client/version/provider/model/session bindings, non-argv prompt transport,
  supervisor-only artifact publication outside repositories/profiles,
  independent core verification and fresh literal review verdict.
- Expires immediately (`expired: true`, `allowed: false`) once any adapter
  qualifies for implementation and fresh read-only review. It never advertises
  support, self-qualifies, reuses historical group-2 sessions, or serves other tasks.

## Client-neutral role and model configuration

`resolveRoleConfiguration` resolves role bindings with strict precedence:

1. Explicit authorized per-run role override (`per-run-override`)
2. Project role default (`project-default`)
3. Explicitly accepted client default (`client-default`)

Project restrictions and operator limits (`allowedClients`, `allowedModels`,
`allowedProviders`, `requireDistinctModels`) constrain every level. Missing,
contradictory, or unavailable bindings stop without host, client, profile,
model, or permission fallback.

### Supported client keys, flags, presets, and profile paths

On POSIX, umask 002 can leave standalone Codex release directories or
npm Codex executables at `0775`. Discovery checks ownership and symlink
targets throughout the resolved path. User-owned group writes require
an enclosing user-private directory (`0700`, no external hard link for
files) or a verified User Private Group. A `0750` home still permits group
traversal. Its group and the writable entry's group must both be the
user's sole primary group, with no other primary or listed member.
Ambiguous NSS sources, missing or malformed identity data and extended
ACLs cannot prove this exception. Non-sticky world writes always fail.
Only system-owned sticky ancestor directories retain their exception.
`inspectPinnedFile()` still forbids group or world writes on the binary
and its immediate parent, and the private-group route requires local
`files` identity sources in `/etc/nsswitch.conf` (stock macOS can use
only the `0700` ancestor route for group writes).

Discovery prefers the `grok` executable and falls back to a trusted
`grok-build` executable. Both map to the existing `grok-build` client key.
Keep the executable selected by each retained role pin. Discovery alone does
not qualify a new contained-review route.

| Advertised client | Supported versions (probed) | Role / client / provider / model selectors & profile paths |
| --- | --- | --- |
| `hermes` | `>=0.23.0 <1.0.0` (`0.23.2`) | Launch argv `--profile <verified-profile> chat --query-file <-\|prompt.md> --oneshot --format stream-json --pass-session-id --in <workspace> -t <file\|file,terminal>` (`cliMode: "chat --oneshot"`); profile keys `model.default`, `model.provider`, `display.busy_input_mode = queue` in `<hermes-home>/profiles/<verified-profile>/` ([terminal-adapters.md#profile-preparation](terminal-adapters.md#profile-preparation)); declarative skill frontmatter keys `autonomous_ai_agents.implementer` and `autonomous_ai_agents.reviewer`; scratch isolation via `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`. |
| `claude-code` | `>=2.1.273 <3.0.0` (`2.1.327`) | Launch argv `--print --output-format json --session-id <session> --permission-mode <plan\|manual> --tools <Read,Glob,Grep\|Read,Edit,Write,Glob,Grep,Bash> --disallowed-tools <...>` with `stdin` (`plan` for read-only reviewers, `manual` for implementers); scratch isolation via `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`; model/provider selection is verified via caller-supplied `effectiveReadback` in `resolveRoleConfiguration` rather than injected into `preparePromptTransport` argv. |
| `codex` | `>=0.167.0 <1.0.0` (`0.169.0`) | Launch argv `exec - -C <workspace> -s <read-only\|workspace-write> --json -o <captureDir>/last-message.txt` with `stdin`; scratch isolation via `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`; model/provider selection is verified via caller-supplied `effectiveReadback` in `resolveRoleConfiguration` rather than injected into `preparePromptTransport` argv. |
| `grok-build` | `>=1.0.89 <2.0.0` (`1.0.89`) | Launch argv `--prompt-file <captureDir>/prompt.md --cwd <workspace> -s <session> --no-subagents --no-leader --output-format json --permission-mode <plan\|default> --disallowed-tools <...>` (`plan` for read-only reviewers, `default` for implementers); scratch isolation via `HOME=<scratchRoot>` and `TMPDIR=<scratchRoot>`; model/provider selection is verified via caller-supplied `effectiveReadback` in `resolveRoleConfiguration` rather than injected into `preparePromptTransport` argv. |

- **Scope, effective verification, and model availability:** Configuration is
  launch-scoped or isolated to a named Hermes role profile / scratch
  `HOME`/`TMPDIR` root. `resolveRoleConfiguration` requires positive
  `effectiveReadback` of `client`, `version`, `provider`, `model`, and `session`
  without reading secret credentials (`credentialsRead: false`), modifying live
  global defaults (`globalDefaultsModified: false`), or accepting an unverified
  alias or account entitlement (`aliasOnly: false`, `entitlementOnly: false`) as
  effective-model proof. External-client model/provider selection is verified
  through caller-supplied `effectiveReadback` rather than injected into
  `preparePromptTransport` argv.
- **Changing or removing an operator selection:** To change a role selection for
  a run, supply a new `perRunOverride` (`client`, `provider`, `model`, or
  `profile` for Hermes). To remove a selection, omit or clear `perRunOverride`
  (reverting to `projectDefault` or `clientDefault`) or retire the disposable
  role profile/scratch config directory—never by silently mutating persistent
  global user settings.
- **One-client sequential or mixed-client execution:** One qualified client may
  serve `orchestrator`, `implementer`, and `reviewer` sequentially in distinct
  fresh sessions (`implementerSession !== orchestratorSession`,
  `reviewerSession !== implementerSession`). Different models are optional
  unless project policy sets `requireDistinctModels: true`.
- **Hermes vs. external CLIs:** Hermes skill frontmatter is declarative input
  only; concrete `--profile` and CLI mode are bound at launch. External CLIs
  (`claude-code`, `codex`, `grok-build`) bind via their own flags and isolated
  config/state paths and never claim or inherit a Hermes profile.

### Qualified role configuration examples

One-client same-model sequential configuration (`requireDistinctModels: false`):

```json
{
  "example": "one-client-same-model",
  "role": "reviewer",
  "orchestratorSession": "claude-orch-1",
  "implementerSession": "claude-impl-1",
  "session": "claude-rev-1",
  "projectDefault": {
    "client": "claude-code",
    "provider": "anthropic",
    "model": "claude-sonnet-4-6"
  },
  "restrictions": {
    "allowedClients": ["claude-code"],
    "allowedProviders": ["anthropic"],
    "allowedModels": ["claude-sonnet-4-6"],
    "requireDistinctModels": false,
    "implementerModel": "claude-sonnet-4-6"
  },
  "effectiveReadback": {
    "verified": true,
    "client": "claude-code",
    "version": "2.1.327",
    "provider": "anthropic",
    "model": "claude-sonnet-4-6",
    "session": "claude-rev-1",
    "credentialsRead": false,
    "aliasOnly": false,
    "entitlementOnly": false,
    "globalDefaultsModified": false
  }
}
```

One-client different-model sequential configuration (`requireDistinctModels: true`):

```json
{
  "example": "one-client-different-model",
  "role": "reviewer",
  "orchestratorSession": "hermes-orch-1",
  "implementerSession": "hermes-impl-1",
  "session": "hermes-rev-1",
  "perRunOverride": {
    "client": "hermes",
    "provider": "xai",
    "model": "grok-4.7",
    "profile": "hermes-dev-review",
    "cliMode": "chat --oneshot"
  },
  "restrictions": {
    "allowedClients": ["hermes"],
    "allowedProviders": ["xai", "google"],
    "allowedModels": ["gemini-4-argon", "grok-4.7"],
    "requireDistinctModels": true,
    "implementerModel": "gemini-4-argon"
  },
  "effectiveReadback": {
    "verified": true,
    "client": "hermes",
    "version": "0.23.2",
    "provider": "xai",
    "model": "grok-4.7",
    "session": "hermes-rev-1",
    "credentialsRead": false,
    "aliasOnly": false,
    "entitlementOnly": false,
    "globalDefaultsModified": false
  }
}
```

Mixed-client configuration (`codex` implementer + `grok-build` fresh read-only reviewer):

```json
{
  "example": "mixed-client",
  "role": "reviewer",
  "orchestratorSession": "orch-1",
  "implementerSession": "codex-impl-1",
  "session": "grok-rev-1",
  "perRunOverride": {
    "client": "grok-build",
    "provider": "xai",
    "model": "grok-code-fast-1"
  },
  "restrictions": {
    "allowedClients": ["codex", "grok-build"],
    "allowedProviders": ["openai", "xai"],
    "allowedModels": ["gpt-5.4", "grok-code-fast-1"],
    "requireDistinctModels": true,
    "implementerModel": "gpt-5.4"
  },
  "effectiveReadback": {
    "verified": true,
    "client": "grok-build",
    "version": "1.0.89",
    "provider": "xai",
    "model": "grok-code-fast-1",
    "session": "grok-rev-1",
    "credentialsRead": false,
    "aliasOnly": false,
    "entitlementOnly": false,
    "globalDefaultsModified": false
  }
}
```

## Non-argv payload transport and supervision

`preparePromptTransport` keeps generated prompts out of argv using the client's
qualified `stdin` or `prompt-file` (`--query-file` / `--prompt-file`) route and
records `promptSha256`, `promptBytes`, and external stdout/stderr/exit capture
paths. Oversized payloads fail closed without retry (`retryAllowed: false`). A
correctly sized transient transport failure permits at most one retry
(`action: "retry-once"`, `maxRetries: 1`) on the exact same qualified route,
client, and session, never a fallback.

`superviseWorkerLaunch` and `handleWorkerStopOrViolation` bind `pid`,
`startIdentity`, `treeIdentity`, and `scratchRoot` outside the worktree. On
budget exhaustion, unexpected exit, or stop, positive immediate identity
readback stops only the exact owned process tree and cleans only `scratchRoot`
(while attempt handoff artifacts survive). Failed identity readback preserves
both process and scratch root. On a process-boundary violation (multiplexer,
subagent delegation, or reviewer write escalation), the adapter invalidates the
result, stops the verified process tree, and preserves `scratchRoot` as evidence
without cleanup.

## Automatic same-session operator interaction

`exposeOperatorInteraction` and `cleanupInteractionView` handle native human
input (`approval`, `credentials`, `clarify`, `input`):

- Prelaunch qualification accepts either a verified `native-cli` same-session
  surface (`herdrRequired: false`) or a prequalified `herdr-fallback` route.
  Herdr proof is required only when the bound fallback is used.
- For `herdr-fallback`, the orchestrator creates a fresh Herdr pane without
  per-pane approval or operator setup, attaches or resumes the same logical
  session after verifying prior process termination (`previousProcessStopped: true`,
  recorded `oldPid`/`newPid`), and forbids duplicate workers, historical pane
  reuse, or task replay.
- Waiting records a `waiting` lifecycle event, suspends group advancement, and
  exposes the session without a separate chat notification, answering the card,
  supplying credentials, or changing permissions. Operator approval records
  `resumed` and continues that same attempt; denial or timeout preserves state
  without reissuing or substituting a worker.
- `cleanupInteractionView` removes an unused adapter-created view only after
  immediate positive verification of adapter ownership, non-orchestrator
  identity, no active worker, and no operator input; otherwise it preserves the view.

## Artifact-first assignments, publication, and recovery

`executeTerminalAdapterAttempt` integrates with `scripts/worker-handoff.mjs`
([artifact-first handoff](worker-handoff.md#artifact-first-worker-handoff)):

- **Locations and bindings:** Each attempt writes outside the repository
  checkout in a unique attempt directory (`0700`): `createAttempt` writes
  sealed `request.md` (`0400`), and `executeTerminalAdapterAttempt` publishes
  `report.md`, `native.txt`, `stderr.log`, `exit.txt`, `lifecycle.jsonl` (plus
  `turn.json` for `completionKind === "turn-end"`), and atomic `result.json`
  (each sealed `0400`), with transport scratch `stdout.log`, `stderr.log`, and
  `exit.txt` under `<scratchRoot>/transport/` (`0600`). `result.json` binds
  `requestSha256`, `identity` (`attempt`, `predecessor`, `role`, `group`,
  `task`, `action`, `workspace`), `runtime` (`client`, `version`, `provider`,
  `model`, `session`), `report`, `nativeReport`, and `evidence` descriptors
  within declared `evidenceRoots`.
- **Adapter-only publication vs. delivery acceptance:** The adapter—never the
  read-only reviewer—publishes `report.md` and `result.json` atomically and
  seals every artifact `0400` inside the `0700` attempt directory without
  writable staging aliases. Process exit `0` or `status: "completed"` is
  lifecycle observation only, never delivery acceptance, plan approval, or
  `tasks.md` progress. A completed review with findings triggers the
  orchestrator-owned correction loop; literal `Verdict: No findings` with empty
  findings and empty coverage limitations is required for candidate review
  acceptance.
- **Evidence retention and safe recovery:** Handoff artifacts under the attempt
  directory survive `scratchRoot` cleanup. Missing, partial, truncated,
  writable, symlinked, or hash-mismatched artifacts throw in `readHandoff` and
  are not admitted (valid result statuses are only `completed`, `blocked`,
  `failed`, `capped`, and `stopped`, and `readHandoff` returns
  `{ executionCompleted, deliveryAccepted: false, planApproved: false, result }`
  on success), preserving the `0700` attempt directory and any sealed `0400`
  files inside it as evidence. Recovery never overwrites an existing attempt or
  assumes cross-client CLI flag or session equivalence: the orchestrator
  dispatches a new attempt directory linked via `predecessor`
  (`predecessorAttemptId`) within the existing continuation and correction budgets.

## Legacy route retirement

After `replacementReadiness` is verified, `resolveLegacyRouteRequest` stops
requests for `code-tab-phase-roles` and operator-selected `herdr-pane-dispatch`
with `status: "retired-route"` and `launched: false`. `code-tab-phase-roles`
points to standalone `claude-code` selection only when `claude-code` is
qualified (otherwise recording it unsupported and naming only qualified
adapters), without modifying installed `.claude/agents` files. `HERDR_ENV`
neither selects nor forces Herdr pane dispatch; Herdr remains available only as
the bound same-session interaction fallback.

## Exclusive candidate runtime

[terminal-adapters.md#packaged-implementer-command](#packaged-implementer-command) uses the existing adapter role
and stdin transport checks, and [runtime bindings](#worker-runtime)
defines its host claim, slot and supervisor bindings. Require independent
qualification for that exact packaged runtime and both roles before use.
Legacy adapter records and bootstrap evidence do not transfer qualification.


<a id="claude-code-host"></a>

# Claude Code host (retired `code-tab-phase-roles` route)

With `replacementReadiness` verified, `code-tab-phase-roles` is retired:
`resolveLegacyRouteRequest({ route: "code-tab-phase-roles" })` stops with
`status: "retired-route"` and redirects to the standalone `claude-code` terminal
adapter in [terminal-adapters.md](terminal-adapters.md) only when `claude-code`
is qualified (otherwise recording `claudeCodeSupported: false` and naming only
qualified adapters), without launching a fallback or modifying installed
`.claude/agents` files.

## Retired subagent templates

Earlier packages included the retired code-tab implementer and reviewer templates.
Do not install those templates into `.claude/agents/`, edit existing copies,
or dispatch subagents for role execution. The standalone `claude-code` terminal
adapter is the replacement after qualification.

## Legacy command token

If an operator sends `/openspec-delivery <name> code-tab-phase-roles`, do not
dispatch subagents; return the `resolveLegacyRouteRequest` retired-route stop.


<a id="claude-code-roles"></a>

# Code-tab role loop (retired)

With `replacementReadiness` verified, the `code-tab-phase-roles` subagent route
is retired. Calling `resolveLegacyRouteRequest({ route: "code-tab-phase-roles" })`
stops immediately with `status: "retired-route"`, `launched: false`, and
`modifiedInstalledAgents: false`.

## Migration and boundaries

- When `claude-code` is qualified in `scripts/terminal-adapters.mjs`, the
  retired-route result sets `redirectAdapter: "claude-code"` and points to
  explicit standalone `claude-code` terminal adapter selection in
  [terminal-adapters.md](terminal-adapters.md).
- If `claude-code` is not qualified in the supplied qualification records, it
  records `claudeCodeSupported: false`, `redirectAdapter: null`, and lists only
  the qualified terminal adapters (`qualifiedAdapters`), without launching a
  fallback.
- Never dispatch `.claude/agents/phase-implementer.md` or
  `.claude/agents/phase-reviewer.md` subagents, require distinct subagent
  `model` fields there, or modify existing `.claude/agents` files in a project.
- The orchestrator remains the sole Git and `tasks.md` writer through
  `openspec-delivery`. Do not mix `code-tab-phase-roles` with Herdr or
  `delegate_task`.


<a id="environment-passthrough"></a>

# Hermes environment passthrough for Herdr executors

Load this only when a selected executor must run `terminal` or `execute_code`
with Herdr context. It configures child-process visibility; it does not create
variables missing from the Hermes process or grant a new Herdr pane lifecycle.

## Boundary

Hermes deliberately sanitizes child environments. A local `terminal` command
may inherit ordinary `HERDR_*` values, but `execute_code` and remote backends
need an explicit allowlist. The allowlist contains exact names only: there is
no wildcard for `HERDR_*`.

Do not pass through `HERMES_HOME`, provider credentials, gateway tokens, or the
entire inherited environment. `HERMES_HOME` selects profile state and must be
bound when the executor process starts, not forwarded to a child command.

## Configure the executor profile

1. Identify the smallest set of values the role actually needs. The standard
   Herdr transport needs `HERDR_ENV` and `HERDR_WORKSPACE_ID`; add
   `HERDR_PANE_ID`, `HERDR_TAB_ID`, `HERDR_SOCKET_PATH`, or `HERDR_BIN_PATH`
   only when the invoked tool reads that exact value. Completion: every name has
   a named consumer and no credential is included.
2. In the selected executor's Hermes profile, use `terminal` to run:

   ```text
   hermes config set terminal.env_passthrough '["HERDR_ENV", "HERDR_WORKSPACE_ID"]'
   hermes config get terminal.env_passthrough
   ```

   Extend the JSON list only with the approved exact names from step 1.
   Completion: the read-back lists precisely the approved names for that
   profile.
3. Restart the executor session or gateway after the configuration change, then
   start a fresh role session. Completion: the running process has reloaded its
   profile configuration; do not assume an existing session's cached allowlist
   changed in place.
4. Use `terminal` to run a boolean-only probe before task delivery. For example:

   ```text
   python3 -c 'import os; names=("HERDR_ENV", "HERDR_WORKSPACE_ID"); print({name: bool(os.getenv(name)) for name in names})'
   ```

   If the role uses `execute_code`, run the equivalent boolean-only probe there
   as well. Completion: each required name is `True` in every tool surface the
   role will use; never print its value into a transcript.

## Failure handling

- If `terminal` cannot see a required name after a fresh executor start, Hermes
  cannot recover it. Stop and require Herdr's guarded per-agent launch path to
  export that named value into the executor process. Do not synthesize it with
  shell interpolation or copy it from another pane/profile.
- If `terminal` sees it but `execute_code` does not, verify the selected
  executor profile's `terminal.env_passthrough` read-back, then restart the
  affected session. Do not weaken Hermes's global secret filtering.
- Configure each live executor profile independently. A value declared for one
  profile must not become a reason to reuse another profile's `HERMES_HOME` or
  credentials.


<a id="profile-preparation"></a>

# Hermes role-profile preparation

Run this only under a separately authorized profile-preparation grant, after
`hermes` is qualified in `scripts/terminal-adapters.mjs`, and before any Hermes
role session is created. It is not pane-selection, packet, review, or
publication authority. If `hermes` is not qualified, `verifyHermesProfilePreparation`
refuses preparation and this procedure does not apply.

## Required values

Prepare every named Hermes profile that will orchestrate or execute a role.
Through `terminal`, set these explicit values with
`hermes --profile <name> config set`:

```text
auxiliary.background_review.enabled = false
curator.enabled = false
curator.consolidate = false
skills.write_approval = true
memory.write_approval = true
display.busy_input_mode = queue
model.default = <operator-selected exact role model>
model.provider = <matching provider>
```

The first three values disable automatic post-turn skill review and curator
maintenance. The approval values stage any remaining skill or memory write.
Queue mode is a persistent profile preference that keeps later operator input
as the next turn instead of redirecting active role work. Pin the exact role
model and provider here rather than switching them in a live pane.

Hermes `metadata.hermes.config` frontmatter fields are declarative non-secret
inputs only; they never select a Hermes profile or CLI operation mode implicitly.
External CLI adapters (`claude-code`, `codex`, `grok-build`) use their own
launch-scoped flags and config paths and never claim or inherit a Hermes profile.

## Verification

For each required key, use two fresh processes and require the same result from:

```text
hermes --profile <name> config get --json <key>
hermes --profile <name> config get --json --raw <key>
```

Pass the collected readbacks to `verifyHermesProfilePreparation` from
`scripts/orchestration-core.mjs`. Start fresh role sessions only after all
readbacks match. Under this profile-prepared terminal adapter route, do not
send `/busy queue`, `/model`, or `/status` into a live pane during setup. A
later config mismatch or package-hash drift is a profile-integrity stop, not a
repair warrant.

## Hermes skill maintenance

Under separate operator profile authority, verify the installed complete
upstream OpenSpec and companion inventories. On Hermes versions with user
skill locks, use `hermes --profile <name> curator lock <skill>` or the Desktop
lock switch for each upstream package. Confirm the selected profile's locks
with `hermes --profile <name> curator status`. A lock blocks Hermes agent
mutation paths. Preserve filesystem isolation for arbitrary local processes.
[Hermes lock implementation](https://github.com/NousResearch/hermes-agent/blob/a3e4e721e60f87319d272a50554cde8c11f22628/tools/skill_lock.py).

For companion packages independently verify
`skills.write_approval = true`, `skills.creation_nudge_interval = 0`,
`curator.enabled = false` and
`auxiliary.background_review.enabled = false` in the selected profile.
Read back the exact effective and raw values in fresh processes. An operator
update needs separate authority, collision checks and a complete backup
outside discovery. Start a fresh session and compare active package bytes
with the reviewed inventory after any approved update.

## Dedicated Codex and contained Claude

For the pending exclusive route, use the separate
[worker bindings](#worker-runtime). An operator prepares the persistent,
pre-authenticated dedicated Codex home and isolated HOME/XDG directories
under separate setup authority. Package pins point to reviewed complete
bytes outside the mutable workspace. Preserve any replaced Codex package in
a private backup outside skill discovery. Compare the complete inventory
against fresh-session discovery before relying on a verified package pin.
The dedicated runner disables host skill discovery and ambient config.
Claude uses its own read-only reviewer configuration and fresh exact session.
Role binding and worker recovery read the pins. Profile installation, login,
update and removal require their own operator action.


<a id="herdr"></a>

# Herdr interaction fallback and pane helpers

With `replacementReadiness` verified, operator-selected Herdr pane dispatch
(`herdr-pane-dispatch`) is retired (`resolveLegacyRouteRequest({ route: "herdr-pane-dispatch" })`
stops with `status: "retired-route"`, `herdrRole: "interaction-fallback-only"`,
`herdrForcedByEnv: false`). `$HERDR_ENV=1` neither selects nor forces a role
transport: launch implementer and reviewer workers through the qualified
terminal adapters in [terminal-adapters.md](terminal-adapters.md). Load
[terminal-adapters.md#environment-passthrough](terminal-adapters.md#environment-passthrough) only for child-tool
context.

Herdr remains in the package for two bounded purposes:
1. The prequalified same-session human-input fallback (`exposeOperatorInteraction`
   with `boundRoute: "herdr-fallback"`).
2. Read-only pane inspection/selection helpers (`scripts/herdr_panes.py`,
   `scripts/herdr-pane-state.mjs`, `scripts/herdr_lifecycle_watch.mjs`) and
   retained legacy-host audits (see Hermes issue
   [#141194](https://github.com/NousResearch/hermes-agent/issues/141194)).

## Same-session human-input fallback (`herdr-fallback`)

When a terminal worker launched under [terminal-adapters.md](terminal-adapters.md)
enters a native human-input wait (`approval`, `credentials`, `clarify`, `input`)
and its bound interaction route is `herdr-fallback`:

- The orchestrator creates a fresh Herdr pane (`freshPaneCreated: true`) and
  attaches to the waiting worker session (`mode: "attach"`) or natively resumes
  that exact session (`mode: "resume"`) after verifying the prior process
  terminated (`previousProcessStopped: true`, recording `oldPid` and `newPid`).
- No per-pane operator approval (`perPaneApprovalRequired: false`), manual
  operator pane setup (`operatorSetupRequired: false`), historical pane reuse,
  task replay, or live `/new`, `/busy queue`, `/model`, or `/status` injection
  is used on this fallback route.
- Wait for the native decision (`waiting` -> `resumed` or `blocked`/`stopped`)
  under [terminal-adapters.md#lifecycle-watch](terminal-adapters.md#lifecycle-watch). Afterwards, `cleanupInteractionView`
  removes only an adapter-owned view after immediate identity verification.

## Read-only pane inspection and retained legacy selection guard

Before reservation or any mutating pane command on a retained legacy Herdr
surface, require explicit operator selection. A timed-out, cancelled, skipped,
unanswered, or undelivered form is a blocker. A sole candidate, an existing
`exec` name, or broad autonomous authority never supplies consent.

1. Capture pane inventory without mutating panes:

   ```sh
   herdr pane list --workspace "$HERDR_WORKSPACE_ID" > <scratch>/panes.json
   python3 <this-skill-dir>/scripts/herdr_panes.py --workspace "$HERDR_WORKSPACE_ID" --orchestrator "$HERDR_PANE_ID" < <scratch>/panes.json
   ```

2. Validate any supplied selection evidence against a fresh `--inspect` readback:

   ```sh
   node <this-skill-dir>/scripts/herdr_lifecycle_watch.mjs --inspect --pane <pane-id> --workspace "$HERDR_WORKSPACE_ID" > <scratch>/inspection.json
   python3 <this-skill-dir>/scripts/herdr_panes.py --workspace "$HERDR_WORKSPACE_ID" --orchestrator "$HERDR_PANE_ID" --selection <scratch>/selection.json --inspection <scratch>/inspection.json < <scratch>/panes.json
   ```

3. Why legacy pane-dispatch is retired: under issue #141194, pane output cannot
   prove session binding, so legacy Herdr role dispatch required per-handoff
   operator approval as the only handoff authority and live slash setup. With
   qualified terminal adapters (`hermes`, `claude-code`, `codex`, `grok-build`),
   do not use `herdr agent prompt` to deliver role packets or inject `/new`,
   `/busy`, `/model`, or `/status`; `resolveLegacyRouteRequest` stops
   `herdr-pane-dispatch` with `status: "retired-route"`.
4. Do not install `herdr integration install hermes` for monitoring: it modifies
   profile state and cannot replace adapter-owned artifact handoffs.
5. An operator stop request pauses the orchestrator goal first (`/goal pause`);
   `/stop` is not an immediate foreground-turn interrupt.


<a id="openspec"></a>

# OpenSpec change orchestration

Load this when the operator has authorized execution of one OpenSpec change.
Selecting or approving a change grants nothing by itself.

For projects selecting exclusive delegation, use the
[packaged runtime](#packaged-implementer-command) and its [role binding](#worker-runtime).
The pinned Linux pair passed sealed synthetic Task-Guided and Goal-First
trials. Delivery owns readback of the original claim and session, exact file
allowlist admission for settled outputs, exact gates and sealed independent
review. A dependent Task-Guided group waits for exact predecessor acceptance.
Goal-First binds the approved Goal Contract digest and single outcome to the
exact candidate. Require the bounded local grant and separate per-run inference
authority. This route blocks on missing qualification or uncertain ownership.

For agent-neutral packets and review, use [worker-handoff.md](worker-handoff.md),
[terminal-adapters.md](terminal-adapters.md), and
[terminal-adapters.md#profile-preparation](terminal-adapters.md#profile-preparation).
It follows delivery-owned policy selection and continuation, with one group per
worker packet. Once `replacementReadiness` is verified, `resolveLegacyRouteRequest`
stops `code-tab-phase-roles` and operator-selected `herdr-pane-dispatch` with
`status: "retired-route"`, redirecting only to qualified terminal adapters
(`hermes`, `claude-code`, `codex`, `grok-build`) without modifying `.claude/agents`
or launching a fallback. The host-specific recipe below applies only to retained legacy
routes until replacement readiness is proved; it does not qualify a terminal
adapter. Do not infer a route from an environment marker or fall back silently.

## Unit and hosts

- The unit is one authorized native OpenSpec change and one named task group from
  its `tasks.md`. Never a second change, an unapproved task, or a whole backlog.
- Use only the qualified terminal adapters in [terminal-adapters.md](terminal-adapters.md)
  (`hermes`, `claude-code`, `codex`, `grok-build`). Legacy requests for operator-selected
  Herdr pane dispatch (`$HERDR_ENV=1`, see `references/terminal-adapters.md#herdr`) or the
  `code-tab-phase-roles` command (see `references/terminal-adapters.md#claude-code-roles` and
  `references/terminal-adapters.md#claude-code-host`) stop at `resolveLegacyRouteRequest` with
  `status: "retired-route"` and name only qualified adapters without launching a
  fallback or modifying `.claude/agents`.
  This reference defines no new host, CLI launcher, wrapper script or apply driver.
  A missing, unqualified or unclear adapter is a blocker.
- The `/goal draft` launch template in `SKILL.md` is the only persisted-goal
  example. Do not dispatch `code-tab-phase-roles` (`references/terminal-adapters.md#claude-code-host`
  retains it only to document the retired-route redirect).

## Roles and writes

- The Driver is the sole Git and `tasks.md` writer, and it uses
  `openspec-delivery` for committed candidate, review and receipt
  checks. Stock OpenSpec apply checkbox writes are mediated: the implementer
  reports evidence and never edits `tasks.md`; the Driver checks a task only
  after verifying the implementation evidence. Include those ticks in the final
  frozen commit reviewed by the independent reviewer. A later checkbox commit
  changes the SHA and requires renewed candidate review.
- Review binds the immutable candidate commit and the approved plan content
  digest. The reviewer is a fresh read-only session distinct from the implementer
  and orchestrator; one qualified client and the same model may be used
  sequentially unless project policy sets `requireDistinctModels: true`.
  A changed head, changed planning content or changed gate evidence
  invalidates review. Per-group verdicts never substitute for review of the final
  delivery SHA. Correct confirmed in-scope findings in the same unit and
  stop at eight correction/review cycles (two only for already-frozen legacy-host
  work) before operator escalation.
- A pull request must not be merged, and its branch must not be deleted, until
  this independent verdict exists for that SHA and findings are dispositioned.
  The verdict is not a GitHub approval and not risk acceptance. This loop does
  not merge or delete the branch.
- GitHub issues and pull requests, when the operator asks for them, document and
  review the change. They are not the task list and not permission to start.
- Integration, receipts and archival stay with the orchestrator through the
  integration skill. This loop stops after the named task group; push, merge,
  documentation writes and any next change need new authority.


<a id="lifecycle-watch"></a>

# Passive Herdr lifecycle watcher (fallback and retained surfaces)

Use only when observing a prequalified Herdr same-session fallback pane
(`herdr-fallback`) or a retained Herdr surface; role packets are launched only
through a qualified terminal adapter in [terminal-adapters.md](terminal-adapters.md),
while `resolveLegacyRouteRequest` stops `herdr-pane-dispatch` with
`status: "retired-route"`. The watcher observes one surface, never sends pane
input, and never decides that the task succeeded.

## Arm and observe

1. Start one background watcher with a fresh absolute receipt outside the target checkout:

```text
node <this-skill-dir>/scripts/herdr_lifecycle_watch.mjs --pane <pane-id> --workspace <workspace-id> --receipt <fresh-scratch>/lifecycle.jsonl
```

Use `background=true`, `persist_on_release=true`, and `notify=true`. That notification means process exit, not readiness. Do not use a notify pattern or an immediate receipt read: the process exits later, and stdout can stay buffered.

2. In the same turn, wait only for arming. Run this in the foreground, not as a background job:

```text
node <this-skill-dir>/scripts/herdr_lifecycle_watch.mjs --wait-armed --receipt <same-receipt> --timeout-ms 10000
```

Require exit 0 and JSON `outcome` `armed`. The baseline is visibly `idle`, with literal pane, workspace, and terminal IDs and `source: pane-output`. Any other result blocks observation: stop that background process with `process_manage`, and do not start another watcher.

3. For a retained Herdr observation, never poll, run `herdr agent wait`, or inject input. The watcher never runs `agent prompt`, `/new`, `/busy`, `/model`, `/goal`, or `/status`. Qualified terminal adapters prepare Hermes profiles offline via `references/terminal-adapters.md#profile-preparation` rather than live pane slash setup; while this watcher runs, pane input stays forbidden.

4. On the exit notification, read the receipt once with `read_file`. The last JSON object is the verdict; earlier `unreadable` lines are samples and can precede `settled`. If the watcher ended `inconclusive`, the role may still be running. Run one fresh `--inspect` and compare its literal pane, workspace, and terminal IDs with the receipt's `final` identity. A verdict that followed `unreadable` events means frames could not be parsed, not that the pane looked unfamiliar: the recorded excerpt shows what was on screen. Only when all three match and the status is `working` may you resume:

```text
node <this-skill-dir>/scripts/herdr_lifecycle_watch.mjs --pane <pane-id> --workspace <workspace-id> --receipt <new-fresh-scratch>/lifecycle.jsonl --resume-from <prior-receipt-path>
```

`--resume-from` takes the earlier receipt path. The watcher reads that receipt itself, inherits its terminal identity and observed `working` evidence, and re-checks every sample against the same terminal. It never trusts a fresh `--inspect` alone: identity drift, a changed terminal, or a non-`inconclusive` prior outcome fails closed. Use a new receipt path; the resumed watcher writes a new receipt and never overwrites the prior one. Resume only once per `inconclusive` receipt. Do not review, close out, or send a status prompt while a role is unresolved.

The default watch has no lifecycle deadline. Add `--deadline-ms <operator-approved-ms>` only for a real task deadline, never as a retry interval. Reads are bounded by the remaining deadline, so a stalled Herdr call cannot turn into a late outcome.

## Outcomes

It uses `herdr agent get <pane-id>` before and after `agent read <pane-id> --source detection`.
On native Windows PowerShell, select `--adapter core` or
`--adapter standalone` explicitly. Core 0.1.23 on PowerShell 7.6.10 was
qualified for disposable terminal transport and readback. For passive Core
inspection use `--inspect --adapter core --core-id <verified-id>
--core-version <qualified-version> --pane <address> --workspace <absolute-cwd>
--created-ms <launch-time> --pid <pid> --directory-id <dev:ino>` with the
retained launch readback. Core inspection binds the exact
terminal and cwd before and after the frame read. It reports an unknown
agent lifecycle until that native client is separately qualified. Windows Core
inspection retains the exact 0.1.23 client and server pin.

Linux/WSL2 and macOS use the same read-only Core inspection flags. Require
matching stable hc and server versions >=0.1.23, an absolute PATH entry for
`hc`, an existing user-owned Unix `HC_TERMINAL_SOCKET` in a private directory,
and canonical absolute socket and cwd paths without symlinks. Retain the
workspace device and inode as decimal `dev:ino`. The 15-second inspection
checks socket identity, server PID and holder, Core ID, terminal address,
creation time, PID and directory around the frame read. Never use standalone
`herdr` with HC_* hints or Core with `HERDR_ENV=1` or a standalone socket.
Mixed attachments stop. No daemon or shell fallback is authorized.
Core lifecycle watch and agent input remain unqualified on both platforms.
Windows standalone inspection requires the retained workspace and pane IDs,
`--terminal-id <id> --worktree <absolute-cwd> --worktree-id <dev:ino>`.
It verifies the foreground cwd and terminal before and after the read.
An unavailable binding prevents frame output. Standalone Windows native
agent lifecycle and input remain unqualified. The separate
release-train-supervisor skill documents Windows PowerShell transport and recovery.

The packaged `herdr-pane-state.mjs` binds literal identities and reads activity
from the current bottom composer/footer. `agent_status`, `state_change_seq`, and
`completion_seq` are not activity evidence: they can remain frozen while Hermes works.
Nor can pane output identify the bound Hermes session: under issue #141194, a
watcher receipt never authorizes a role handoff, and historical per-pane
approval on legacy Herdr role dispatch is why `herdr-pane-dispatch` is retired
via `resolveLegacyRouteRequest` (current role continuations use qualified
terminal adapters and `workerContinuationDecision`).
`settled` requires observed post-baseline visible `working`, then two matching
visible `idle` samples. Stable `blocked` is not completion. Identity drift or an
API error fails closed; unfamiliar UI is inconclusive. Never use old transcript
`Working`/`∴ Thought for` lines to infer live activity.

The supported English CLI has either a `☤ ❯` composer or a named-session prompt
ending in `❯`, plus a `☤` status footer. Working needs the busy-queue placeholder
plus a live `⏱`/spinner or `ctrl+c stop` hint; idle needs an empty composer and
frozen `⏲` without that stop hint. Drafts, queued input and live subagents are
reported as ambiguous rather than idle. Other skins, locales, TUI layouts, truncation or overlays
require operator recovery, not an automatic fallback to metadata.

An `unknown` status carries a `reason` in two classes, and the watcher treats them
differently. `composer-text` and `queued-input` are readable screens whose input is
ambiguous: they stop the watch at once, because no observation can prove such a
pane idle. `no-composer`, `no-footer` and `no-activity-marker` mean
the frame itself could not be read. A repaint in flight hides the composer and
footer rows for milliseconds, so one such sample is not evidence of an unfamiliar
UI: the watcher tolerates `--unknown-tolerance <n>` consecutive unreadable frames
(default 3, minimum 1), records each as an `unreadable` event, and resets the
streak on the next recognized sample. A streak that reaches the tolerance still
stops the watch, so an unrecognized pane cannot be monitored forever.

Every recorded unreadable sample keeps a bounded `frame` excerpt, at most six
control-free lines. The pane repaints within milliseconds, so a later `agent read`
cannot reproduce the frame: without that excerpt a receipt asserts a state no
surviving evidence supports. Receipts are created mode 0600, and the excerpt is the
same visible tail the operator already sees.

A pending human prompt is detected by the glyph Hermes puts in front of the
composer, not by panel prose. The glyphs are the same in every locale, while the
panel titles are translated: `🔐` password, `🔑` credential, `⚠` approval,
`✎`/`?` clarify, `⚙` connection. A `blocked` status carries the matching
`reason`: `password-prompt`, `credential-prompt`, `approval`, `clarify` or
`connection`. Prose in the transcript that merely names a prompt is not a
pending prompt and remains `idle` when the composer is empty.

| Outcome | Meaning | Action |
| --- | --- | --- |
| `settled` | Working seen, then stable completion. | Verify artifacts. Not success by itself. |
| `blocked` | Stable post-baseline block. | Stop. Use the native approval surface. |
| `timed_out` | Explicit deadline elapsed. | Stop. Do not resend. |
| `inconclusive` | Ambiguous input, or unreadable frames past the tolerance. | Stop, or resume once with `--resume-from`. |
| `monitor_failed` | Identity or API failure. | Stop. |

A fast task that is never sampled working cannot settle. With frozen metadata,
there is no reliable `inconclusive_fast` counter signal: the watcher stays armed
until visible work, an explicit deadline, or operator stop. Do not resend a packet.

A resumed watch inherits the earlier working evidence, so it can settle without
re-observing `working` in its own samples; it still requires the same terminal
and two matching stable terminal samples. It sends no input and starts no new
role. A later `inconclusive` is not success, and the same receipt cannot be
resumed twice. Any new role attempt is launched through a qualified terminal
adapter after factual verification.

For every non-`settled` outcome, read the recorded events first: a transient unreadable frame is already preserved there with its excerpt, and a later `agent read` cannot reproduce it. Then capture `herdr agent get`, `herdr agent read`, and external artifacts. Never inject a status request while watching. Waiting is an external process, so it spends neither executor tokens nor goal turns. A deadline bounds polling and debounce; it cannot become a late `settled`.

# Packaged implementer command

[Historical qualification](#worker-runtime) covers its exact launcher
and original dedicated Codex and contained Claude bindings. Schema 2 admits
explicit configurations only when separate offline and bounded live evidence
matches the selected package bytes, settings, executable, containment and
relay. The local grant and provider-run authority remain separate.

Use Node 22 or later on Linux with Python 3, procfs and pidfds. Run the pinned
package outside the mutable checkout and supply protected records from the
orchestrator. Each absolute JSON input is a single-link sealed file under an
owner-private directory. Retain its expected SHA-256 independently. Hash
record bytes directly. Generated record hashes use compact, recursively
key-sorted JSON followed by a final LF. The portable request hash covers
the exact Markdown envelope generated by `requestBytes` in
`scripts/worker-handoff.mjs`.

On Linux/WSL2 only, select one Codex worker using a `posixCore` path and
SHA-256 locator and matching grant `posixCoreSha256`. Retain a separate
private schemaVersion 1 `posix-core-implementer-qualification` record with
`kind` set to that string, `runtimeSha256`, exact owner-private linked `workspace`,
`worker` executable pin, role `qualification` digest, canonical `executable`
(hc) and `python` (/usr/bin/python3 target) pins, Core `version`, `coreId`,
`socket`, `socketId` (dev:ino) and distinct `supervisor` identity.
Require a live pilot for the exact host and worker, including native sandbox,
private request, nested multiplexer prohibition, cancellation, Linux subreaper
settlement, original terminal readback and owned cleanup. Keep review separate
and read-only. Environment hints and offline tests grant no authority.
macOS has no qualified exclusive containment backend.

On Windows, select Core with the assignment's `windowsCore` locator and
the matching `windowsCoreSha256` in its execution grant. Use a single
Codex assignment and separately qualified native `hc.exe`, Windows
PowerShell and Python executables. The qualification pins the installed
runtime, worker binding, Core executable, version, Core ID and canonical
linked worktree. Pin the exact host qualification outside all mutable
and worker-owned roots. The original Core terminal keeps its private
request and native Windows Job settlement bound to the held claim.
Codex CLI 0.172.0 requires its separately provisioned elevated Windows
sandbox for restricted-read and workspace-write containment checks.
The Core transport and Job settlement pilot verifies the outer transport.
Require the native sandbox smoke check before delivering a worker request.

```text
node run-implementer.mjs --runtime-identity
node run-implementer.mjs --inspect INPUT INPUT_SHA256
node run-implementer.mjs --run INPUT INPUT_SHA256
node run-implementer.mjs --run-standalone INPUT INPUT_SHA256
node run-implementer.mjs --recover INPUT INPUT_SHA256
node run-implementer.mjs --cancel INPUT INPUT_SHA256
node run-implementer.mjs --release-slot INPUT INPUT_SHA256 RELEASE RELEASE_SHA256
node run-implementer.mjs --release-claim INPUT INPUT_SHA256 RELEASE RELEASE_SHA256
```

- `--runtime-identity` hashes the exact launcher and supporting runtime files.
  `--inspect` reads the original attempt without starting a worker or
  publishing a handover.
- `--run-standalone` selects one schema 2 assignment under a Goal-First
  grant. It uses the same host claim, physical slot, native preflight, bounded
  supervisor and sealed handover as `--run`.
- `--run` checks bounded local delegation authority and checkout admission,
  reserves the slot, publishes the initial claim with its launch record,
  and runs native preflight before foreground launch. The selected
  provider route uses a separate single-run inference record. A batch
  admits up to four independent assignments, subject to every grant’s
  narrower batch bound. Output remains in input order and names each attempt.
  Dependent groups and corrections require separate, ordered invocations.
- `--recover` observes the same original process or verifies and publishes
  its settled handover if necessary. It never sends the original prompt again.
- `--cancel` records a stop request for the positively identified original
  supervisor and worker. The supervisor owns signals and descendant
  settlement. The original claim and slot remain held pending readback.
- `--release-slot` requires the latest attempt’s exact settlement and a separate
  protected release receipt. `--release-claim` requires the same settlement,
  slot release and verified assignment closure. Both retire records under
  the host registry for later audit. Neither gives Git, task update, profile
  provisioning, publication or delivery acceptance authority.

Stdout contains the JSON outcome. A foreground run emits structured milestone
and heartbeat JSON lines on stderr. Use `readHandoff` with the retained expected
request and runtime to validate the final result. Treat running, unknown,
incomplete, blocked, capped and stopped states according to the retained
authority and [runtime bindings](#worker-runtime).

## Input and authority

The input has `schemaVersion: 1` and `assignments`. Each entry has `request`
(the [portable worker request](worker-handoff.md#artifact-first-worker-handoff)), `approval`, `grant` and
`host`. The last three are `{ path, sha256 }` locators. The approval and grant
paths also appear in the portable authority object. The implementer uses
one fresh evidence root, exact mutable file paths, a positive budget in
minutes and the required captures `native.txt`, `lifecycle.jsonl`,
`stdout.jsonl`, `stderr.log` and `launch.json`. The native write roots are the
containing directories of the allowed files. Delivery enforces the exact file
allowlist when admitting settled outputs.

Each assignment may include `implementer`. It defaults to `"codex"` and
must match the selected host pair. Use `"agy"` with exactly one assignment
and its qualified schema 4 pair.

Approval and execution grant both carry `schemaVersion: 1`, `kind`,
`workspace`, `change`, normalized `repository`, exact `plan`, `planDigest`,
`orchestrator`, `authorSession`, `mode` (`task-guided` or `goal-first`),
`policyRevision` (integrated policy commit) and attached `branch`
(`refs/heads/...`). Approval is `exact-plan-approval` for Task-Guided or
`exact-goal-approval` for Goal-First and carries `approved: true` and
`approvedAt` (Unix milliseconds).

The separate `local-execution-grant` adds these fields.

| Fields | Binding |
| --- | --- |
| `approvalSha256`, `hostSha256`, `requestSha256` | Exact approval, host config and portable Markdown request. |
| `localOnly`, `stop`, `mutablePaths`, `restrictions` | True, matching stop and scoped output paths, and retained restrictions. |
| `commits` | Optional boolean for the orchestrator's delivery decision. Omission grants no local commits. |
| `head`, `checkoutIdentity` | Exact clean launch HEAD and checkout device/inode as decimal strings under `device` and `inode`. |
| `eligibleTasks`, `accepted`, `knownWorkspaces` | Eligible native task IDs, ordered accepted predecessors, and explicitly known sibling clones. |
| `issuedAt`, `expiresAt`, `limits` | Grant time fence in Unix milliseconds and positive `stdoutBytes`, `stderrBytes`, `maxTurns`, `totalMs`, `groupMs`, `batchSize`, plus nonnegative `corrections`. The per-attempt `timeoutMs` is required for frozen policy and optional under the prospective Goal-First rule. |
| `inference` | Protected locator for the separate one-run provider authorization. |
| `overrideSha256`, `continuation` | Null unless independently authorized. Overrides pin canonical override bytes. Continuations pin a protected record. |
| `normalizedPlanDigest` | Additional task-normalized Git plan digest for Goal-First. |

The verified integrated policy revision selects the prospective rule when its
current exclusive worker runtime spec contains both deadline and continuation
requirements. The Goal-First default is 30 minutes. The independently pinned
host binding can set an integer `goalFirstTimeoutMs` from 1 to 10,800,000.
The effective limit fits the request, any explicit grant `limits.timeoutMs`,
and the remaining grant, group, assignment, role and inference windows after
reserving native preflight. The `supervisor-armed` milestone reports the
admitted `timeoutMs`. Task-Guided and earlier Goal-First approvals retain
their explicit limit up to 600,000 ms. Shared ceilings are 8 MiB per stream,
128 native turns, 180 minutes per assignment, eight corrections and four batch members.
Native sandbox preflight consumes the held wall-clock grant. Successors
inherit the original time fence and can narrow limits. Each accepted
predecessor is `{ task, candidate, receipt }`. Its `accepted-dependency`
record binds `task`, `change`, `candidate`, `plan`, `planDigest` and
`verdict: "pass"`. The runtime checks real Git ancestry, the planning bytes
and current native checkbox order under the repository lock before publishing
an initial claim or successor launch. Admission failures before publication
leave the active claim or attempt history intact. The runtime checks known
worktrees and clones for overlap. The orchestrator supplies accepted evidence
from the delivery gates and records the actual approved authority.
The inference record has `schemaVersion: 1`,
`kind: "worker-inference-authority"`, `attempt`, `requestSha256`,
`hostSha256`, `orchestrator`, `maxRuns: 1` and `expiresAt`.
Its time fence fits inside the local execution grant.

The independent `host` locator pins a `schemaVersion: 1` host binding with
`runtimeSha256`, `pair`, `override` and `restrictions`. A complete pair has
`implementer` and `reviewer`. Restrictions enumerate `allowedClients`,
`allowedModels` and `allowedProviders` and set `requireDistinctModels`.
An override is null or `{ attempt, expiresAt, pair }` and passes the same
checks as a default pair. See [runtime bindings](#worker-runtime) for
role, supervisor and release record details.


<a id="worker-runtime"></a>

# Exclusive worker runtime bindings and recovery

[terminal-adapters.md#packaged-implementer-command](#packaged-implementer-command) describes the local implementation
assignment and authority. A verified adopting parent binds the qualified
Codex or Antigravity Implementer and independently selected Direct-CLI Reviewer. Older
frozen assignments use the pinned original runtime and retained evidence.

## Pair and sandbox

Use a schema 4 paired host with `runtimeSha256`, `pair`, `override`, `restrictions`
and a pinned schema 2 `roleBindings` record. A bounded override names the exact
attempt, approved expiry, complete pair and role binding pin. Each role provides
client, model, provider, version, route, configuration and pinned file inventory.

- The Implementer uses route `codex-native-named-workspace-write`, the
  exact approved native executable, `codexHome`, isolated `home` and `xdg`,
  and independent offline and live qualification. The physical `slot` equals
  `codexHome`. Its configuration enables dedicated auth, suppressed ambient
  discovery and named workspace-write.
- The Reviewer uses route `direct-cli`, the effective selected client and
  exact independently pinned configuration, minimum two inventory pins and a fresh
  `session` UUID. Keep reviewer and implementer evidence and grants independent.
  [Review launch and replay](worker-handoff.md#direct-cli-candidate-and-approach-review).

Provision the worker authentication separately. Keep the dedicated Codex home
free of ambient `config.toml`, rules and skill discovery. The runner executes
the pinned native binary directly with `exec --json --ephemeral`,
`--ignore-user-config`, `--ignore-rules` and
`--enable skip_host_skill_discovery`. The named profile `worker` uses the containing
directories of allowed files as workspace write roots, denies writes to frozen
tasks and protects Git, publisher and profile locations. After settlement,
delivery admits changes against the exact file allowlist. The launch clears
inherited session, Python, provider and publishing variables and uses a fixed
PATH and isolated HOME and XDG config.
The controller never opens the worker’s credential file. An authentication
failure stays on the selected dedicated route and requires operator handling.
Do not share `CODEX_HOME` with a parent session or copy credentials into
a package or handover.

Selection of the native named profile requires its configuration to
take precedence over legacy `-s workspace-write`. The runtime passes
the named settings explicitly. Its preflight checks version, read-only
write denial, disposal of a writable workspace control, and denied
access to protected benign paths. It compares checkout status before and
after. Unsupported namespaces, path resolution, UID or capability settings
block launch. Keep the tested security controls at the operator boundary.
Other hosts, clients, versions and routes require independent qualification.
Hermes `advanced-delegation` is unqualified for this runtime and ineligible
for contained review.

## Antigravity implementer

Use the `agy-bubblewrap-workspace-write` route with `home` and `xdg` as
distinct owner-private directories and `slot` equal to `home`. The
independently pinned role configuration has `schemaVersion: 1`,
`role: "implementer"`, `auth: "dedicated-native-home"`,
`disableHostDiscovery: true`, `permissionMode: "strict-file-tools"`, and
a `bubblewrap` executable locator. The `roles.json` binding names
`client: "agy"`, `provider: "google"`, the model and effort, the pinned
native executable and an exact checked version. The route uses stdin.

The existing `explicit-route-qualification` record pins separate offline
and live controls. For Antigravity the subject also carries
`hostIdentitySha256`. Compute it from canonical JSON plus LF of
`{ machineId, profileIds }`, where `machineId` is the Linux machine ID
and `profileIds` is the ordered HOME and XDG device/inode inventory. Both
reports must prove the shared controls plus `exactWorkspace`,
`exactPathAllowlist`, `newNativeSession`, `fileToolsOnly`, and
`serviceConnectivity`. Keep the bounded live grant and the positive and
negative control evidence with the independent supervisor. A synthetic
run exercises the route using fixture identities and pins.

The linked worktree must have canonical paths that can be represented in
native file permission rules. A parent directory must already exist for
each allowed new file. The runtime protects the top-level OpenSpec
directory and active changes. Worktree Git state stays outside the mount
set. The worker starts one fresh conversation without resume, inherited
profile variables or shell tools. The settled stream must match the
requested worktree, model, strict policy and native conversation ID.
Automatic progress continuation after a supervisor timeout remains a
Codex route.

## Ownership and replay

The fixed registry is `~/.exclusive-worker-runtime-v1` under the OS account’s
passwd home. Every worktree and clone on the qualified host must see
the same private registry. SSH and HTTPS origin spellings normalize to
one repository key, with the full change name as the other claim component.
Physical slots separately fence canonical profile paths and device/inode
identities. The shared admission lock serializes checkout identity checks.
Claims record the checkout device and inode to fence aliases. An active
older claim without that identity blocks new admission until reconciled
through its original pinned runtime. Initial admission reserves the slot
before publishing the claim and its launch record together. A busy slot
leaves the claim available for retry.
A published claim remains occupied until a verified explicit release.
An incomplete published record or unknown owner blocks reuse. Preserve the registry
and handover bytes for read-only diagnosis and any separately authorized
repair. Designate one OS user and shared host registry per qualification.

The original attempt has a protected launch record, preflight proof,
native leader and supervisor birth identities, delivery and session markers,
and the bounded supervisor’s raw settlement. OS process birth includes PID,
session ID, kernel boot ID, namespace and start time. A supervisor arms
this binding before streaming the request over stdin. The supervisor
records natural exit, timeout, quotas, cancellation and descendant
settlement separately from native report status. Recovery can observe the
original attempt after interruption and replay a late sealed result.
Process, scope or handover drift blocks admission. A process observed as
waiting may only receive an operator decision through its verified
original native surface. If that surface is unavailable, let the bound
expire or use authorized cancellation. The runner sends no credentials
or approval input.

For a successor, `continuation` pins an
`exclusive-runtime-continuation` record with `schemaVersion: 1`, `change`,
`plan`, `planDigest`, `orchestrator`, `previousAttempt`, `attempt`, `task`,
`priorResultSha256`, `priorSettlementSha256` and `reason`. Use the same
pinned role configurations, a fresh reviewer session and verified slot release. A `native-turn-cap` continuation
needs `verifiedProgress: true` and the matching `progressSha256` of the
retained native progress capture. A `review-correction` names the exact
`rejectedCandidate`, `reviewSha256` and `inScopeFinding: true`.
An `ordered-successor` names the `acceptedCandidate` for its predecessor.
Delivery replays the ordered predecessor's exact gate and review observations
or the correction's exact failure before advising dispatch. Native cap
continuation also requires delivery's once-only policy check. Keep the
new role attempt bounded and verify its distinct returned session.
One native cap continuation is available per native task. Wall-clock or
supervisor-limit stops cannot supply a native-cap continuation.

Release uses an `exclusive-runtime-release` record with
`schemaVersion: 1`, `action` (`release-slot` or `release-claim`),
`claimId`, `change`, `attempt`, `orchestrator`, `settlementSha256`,
`quiescent: true` and `falloutVerified: true`. Claim release also requires
`assignmentClosed: true` after a verified slot release. A process that
survived leader exit, unsettled probe or unknown identity requires
reconciliation before any replacement. Result publication records the
original association and never advances tasks or delivery state.

## Goal-First supervisor timeout

Under the prospective integrated policy, read back the original delivery
boundary and sealed handover. A productive timeout has a protected
`timeout-progress.json` with the exact checkout HEAD, settlement hash, and
before and after output fingerprints. The runtime verifies those bytes, the
sealed result, Git state and current output scope again before dispatch.

Use the existing protected slot-release receipt and retain the assignment
claim. The successor's `exclusive-runtime-continuation` record uses
`reason: "supervisor-timeout"`, `verifiedProgress: true`, and
`progressSha256` over the protected progress record. Include the existing
prior result and settlement hashes and exact attempt, action, plan and
orchestrator bindings. The same checkout and qualified role bindings must
pass fresh native preflight. A fresh attempt and independently bounded
inference grant are still required.

The launch record retains its predecessor, progress seal, elapsed and
remaining wall time, and consumed correction count. A second supervisor
timeout stops. Native turn-cap recovery remains separate and shares held
correction authority in an assignment that uses timeout continuation.
A timeout or checkpoint leaves the native outcome pending.
