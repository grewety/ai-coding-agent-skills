---
metadata_version: 1
artifact: spec
capability: exclusive-worker-runtime
---
# exclusive-worker-runtime Specification

## Purpose

Run an approved implementation assignment through a dedicated worker and reconcile the original attempt after interruption. Give delivery verified ownership and settlement evidence across worktrees and clones on one execution host.

## Requirements

### Requirement: Exclusive host assignment and role reservation

The packaged runtime SHALL acquire a non-blocking host-wide claim before any checkout or profile mutation and retain the assignment across implementation, review, interruption and recovery. It SHALL reserve the actual role slot separately and release it only after verified settlement and quiescence.

#### Scenario: Two checkouts compete for one change
- **WHEN** two invocations in separate worktrees or clones of the same repository request the same full change name
- **THEN** one canonical repository-and-change claim wins and only its owner can begin delegation
- **AND** the loser reports occupied without touching the checkout, profile or worker.

#### Scenario: Authority changes at claim time
- **WHEN** the winner rereads the workspace, approved plan or Goal Contract, allowed paths, group or outcome, restrictions, budgets and required inputs under the claim
- **THEN** a mismatch, unresolved overlapping contract, unexpected dirty checkout or unverified required locator blocks reservation and launch
- **AND** the durable assignment binds the exact approved identity, checkout and role attempt before delivery of its request.

#### Scenario: Idle-looking role slot
- **WHEN** a worker leader exits, a persisted claim is missing or a PID is reused
- **THEN** the adapter requires the original process birth identity, owned session, process-tree settlement and explicit release before it can reuse the canonical physical profile or configuration slot
- **AND** unknown ownership remains occupied or blocked.

### Requirement: Qualified paired worker bindings

The exclusive runtime SHALL use a data-only request, a qualified external Implementer and a separately bound independent Direct-CLI Reviewer. It SHALL verify effective role settings, identity, permission scope and fresh independent sessions. Project policy SHALL retain any distinct provider or model requirement.

#### Scenario: Reuse a verified project pair
- **WHEN** project-default bindings or an authorized override pass the original assignment and preflight checks
- **THEN** reuse the exact resolved pair for eligible work and corrections. Unavailable, changed or ambiguous bindings block dispatch without inline fallback or adapter substitution.

#### Scenario: Persistent Codex worker authentication
- **WHEN** the selected Implementer is qualified Codex
- **THEN** keep its verified dedicated worker `CODEX_HOME`, isolated home and XDG settings, pinned executable and native workspace-write boundary, including suppression of ambient skill and profile discovery
- **AND** surface auth failure on the same route without copying credentials or touching profiles.

#### Scenario: Verify actual role boundaries
- **WHEN** qualifying the Implementer and checking the Reviewer binding
- **THEN** verify the Implementer's existing native write, protected-path access, credential, claim and supervision controls with benign positive and negative evidence
- **AND** admit the Reviewer through fresh Direct-CLI sessions, the disposable packet boundary, untouched-worktree checks and exact receipt replay. The review client has the operator's normal host authentication and process access.

### Requirement: Verify checkout containment before dispatch

The runtime SHALL smoke-test the selected implementer sandbox in a new checkout or execution environment before product edits, and block the assignment if it cannot prove the expected permissions.

#### Scenario: Read and disposable write checks
- **WHEN** an operator first uses the qualified route in a new host, container or checkout
- **THEN** a benign file is readable in read-only mode with a denied write, a unique disposable workspace file can be created, read back and removed in workspace-write mode, protected-path access is denied as required, and checkout status matches its pre-probe state.

#### Scenario: Native containment unavailable
- **WHEN** namespace, UID, path or binary resolution prevents the smoke check from proving isolation
- **THEN** the runtime reports the failed predicate and a bounded operator decision without starting product work or widening permissions.

### Requirement: Bounded foreground supervision and sealed handover

The adapter SHALL bound worker and independently admitted parallel-batch runs with explicit deadlines, stream quotas and structured milestone progress. The adapter SHALL bind its sealed file handover to the original request, process, session and generated result.

#### Scenario: One foreground run yields admissible evidence
- **WHEN** the native worker settles within its limits
- **THEN** the verified request and native report are retained outside checkouts and profiles as `request.md` and `report.md`, with adapter-only no-clobber publication of `result.json` and verified capture hashes
- **AND** foreground milestones support progress display while only sealed readback may inform delivery.

#### Scenario: An unrelated terminal signal resembles completion
- **WHEN** a prompt echo, Herdr side-thread `done`, apparent uptime, unsent draft or unverifiable terminal exit is observed
- **THEN** it cannot publish or admit a result, tick a task or advance delivery
- **AND** a worker-authored, tampered, truncated, mismatched or incomplete handover is rejected.

#### Scenario: Parallel foreground batch
- **WHEN** an authorized batch contains independently admitted assignments
- **THEN** every assignment first owns its own claim and idle slot, and the batch remains foreground and bounded with an identity-bound outcome per attempt
- **AND** a conflicting assignment or a dependent group cannot use a batch to bypass claim or delivery order.

### Requirement: Original-attempt recovery and process-tree quiescence

Restart, timeout and cancellation SHALL reconcile the original attempt before any replacement or advancement. Where termination is required the adapter SHALL verify identity-bound process-tree quiescence, including descendants, before releasing the claim or slot.

#### Scenario: Supervisor crashes after request delivery
- **WHEN** the operator resumes and the original worker or late result is positively identified
- **THEN** recovery observes that same session or admits its verified terminal handover exactly once
- **AND** missing, contradictory or uncertain identity preserves evidence and stops without replay, budget reset, overwrite or termination of an unrelated process.

#### Scenario: Leader exit leaves a child or the session identity drifts
- **WHEN** the leader exits, the wall-clock deadline expires or a surviving child can still write
- **THEN** the adapter retains separate native and supervisor outcomes, proves the identified process tree quiescent or reports a blocker, and denies replacement while ownership or fallout is uncertain.

#### Scenario: Native input wait and native turn cap
- **WHEN** the adapter verifies a native approval or credential wait
- **THEN** only the operator can answer in the original session, and an unverifiable or unresolved wait stops
- **AND** a native turn cap, as distinct from a timeout, allows at most one separately recorded same-action continuation with verified progress, quiescence and remaining authority.

### Requirement: Implementer adapter qualification

Standalone Goal-First and exclusive Implementer routes SHALL bind an allowlisted adapter to the verified effective settings and require offline and bounded live qualification for the selected route. An absent or unqualified route SHALL return `unsupported` with its exact blocker before product dispatch.

#### Scenario: Promote an Implementer backend
- **WHEN** evaluating Codex, Claude Code, Hermes with an explicitly named `--profile`, OpenCode, Pi, `agy` or `grok-build` using separately admitted positive and negative controls
- **THEN** promote only a route that proves native OS workspace-write containment without interfering nested sandboxing, isolated HOME and XDG configuration, effective skill-discovery suppression and intended model, provider and reasoning-effort mapping
- **AND** prove exclusive host claims, protected-path denials, non-interactive bounded supervision, process-group quiescence and sealed file-based handover from the original attempt.

#### Scenario: Absent binary or failed control
- **WHEN** a target binary is absent on the qualification host or containment, non-interactive handover or another required invariant cannot be demonstrated
- **THEN** retain the backend's `unsupported` disposition with the specific failed or unavailable prerequisite
- **AND** refuse product dispatch through that backend while independently passing routes remain eligible.

#### Scenario: Discover a contract-only Implementer route
- **WHEN** an operator selects Kilo, Gemini or another unqualified adapter for a real Implementer assignment
- **THEN** return `unsupported` before dispatch even when the CLI was discovered and its version satisfies policy.

### Requirement: Bounded Goal-First attempt deadline

The Goal-First implementer supervisor SHALL default a new attempt to 30 minutes before applying tighter authorization. An explicit host setting SHALL provide a finite validated override. The effective attempt deadline SHALL fit both the runtime's finite limits and the exact grant's remaining wall clock.

#### Scenario: Default and valid override
- **WHEN** a new Goal-First attempt has no explicit deadline or supplies a valid finite override
- **THEN** admission reports the effective default or selected override and the supervisor enforces it without extending the original execution budget
- **AND** a tighter remaining local deadline is honored, and retained explicit legacy limits remain valid.

#### Scenario: Invalid or unavailable time authority
- **WHEN** an override is malformed, out of bounds, conflicting, or the grant has no verified positive time remaining
- **THEN** the attempt is refused before launch and the runtime reports the failed condition.

### Requirement: Bounded progress-based timeout continuation

The runtime SHALL allow at most one automatic same-outcome continuation after a verified supervisor timeout. It SHALL reconcile the original attempt, verify preserved in-scope progress, and account against the original authority before dispatching a fresh attempt.

#### Scenario: Safe continuation after productive timeout
- **WHEN** the original attempt timed out, its process tree and adapter settled with identity-bound evidence, and a before/after checkout comparison proves attributable in-scope progress
- **THEN** the orchestrator rechecks unchanged plan, checkout and role identity, native workspace-write containment, exclusive claim and idle slot, and the original scope and restrictions
- **AND** it durably records the predecessor, verified progress and consumed time and correction authority, then admits one bounded successor for the same outcome with a fresh attempt identity.

#### Scenario: Timeout without a defensible successor
- **WHEN** evidence is missing or stale, the checkout has no attributable progress or contains disallowed changes, the prior process can still write, ownership conflicts, authority has expired, or the automatic continuation was already consumed
- **THEN** recovery preserves work and evidence, refuses a successor and never resets budgets or releases an unsettled slot.
- **AND** neither a timeout nor a progress checkpoint can tick tasks or substitute for an accepted handover. Existing native approval waits and native turn-cap continuation retain their separate checks and share the original execution budgets.

### Requirement: Codex schema-4 qualification compatibility
The implementer adapter SHALL support schema-4 qualification for Codex 0.172.0 and later compatible versions while retaining the existing qualified-route admission controls.

#### Scenario: Compatible qualified Codex
- **WHEN** the observed Codex version and schema-4 evidence satisfy every applicable qualification control
- **THEN** worker-backed execution can be admitted without a direct-edit fallback.

#### Scenario: Qualification evidence is inadequate
- **WHEN** version, effective settings, native containment, controls or evidence are unsupported, missing or mismatched
- **THEN** dispatch remains blocked with the actual failed predicate and no automatic fallback.

### Requirement: Refuse non-Linux bounded worker execution

The Linux-backed bounded worker supervisor and its direct foreground implementer entry point SHALL reject unsupported hosts before process launch or worker state creation. The refusal SHALL identify the unavailable supervision or unsupported host. The separately selected Windows Core route SHALL use its own qualified supervision. Existing direct-process behavior on Linux and macOS SHALL be preserved.

#### Scenario: Valid execution inputs on an unsupported platform
- **WHEN** deterministic tests present otherwise valid inputs to the Linux-backed entry points on simulated `darwin` and `win32`
- **THEN** each rejects with its platform refusal diagnostic
- **AND** no worker process, evidence directory, claim, registry entry, or role slot is created.

#### Scenario: Linux lifecycle verification remains enabled
- **WHEN** the suite runs on Linux
- **THEN** it exercises existing process, resource and original-attempt settlement checks with their original assertions
- **AND** tests requiring Linux process metadata or the Linux supervisor are skipped with an explicit reason on unsupported hosts.

### Requirement: Optional exclusive sub-worker route
The exclusive worker runtime SHALL remain an explicitly selected sub-worker isolation route with its existing qualification, claim, containment and settlement requirements.

#### Scenario: Exclusive mode selected
- **WHEN** an adopting project explicitly selects exclusive worker runtime
- **THEN** the Driver uses the qualified bounded sub-worker route and retains its original settlement evidence.

#### Scenario: Direct Driver mode
- **WHEN** exclusive worker runtime is not selected
- **THEN** the direct Driver route does not require an exclusive sub-worker dispatch.

### Requirement: Terminal adapter capture and process custody

The terminal adapter SHALL bound each worker stream, confine transport writes to the approved canonical capture root, and establish identity-bound process-tree quiescence before publishing or admitting a handoff. Unverifiable safety SHALL fail closed.

#### Scenario: Worker completion leaves descendants
- **WHEN** an attempt completes, times out or violates a limit while owned descendants may remain
- **THEN** the adapter verifies ownership, terminates and waits for the entire owned tree, and positively verifies quiescence before publication or handoff readback
- **AND** uncertain identity or settlement blocks admission without signaling an unrelated process.

#### Scenario: Empty group has uncertain descendant coverage
- **WHEN** a deterministic mock reports an empty process group but cannot establish containment of every descendant from launch through settlement
- **THEN** the adapter fails closed and neither `publishResult` nor `readHandoff` runs.

#### Scenario: Worker output exceeds a stream cap
- **WHEN** stdout or stderr exceeds its explicit byte cap
- **THEN** capture remains bounded in memory and on disk, the excess is handled deterministically, and the attempt cannot be admitted as a successful handoff.

#### Scenario: Transport path is redirected
- **WHEN** a capture target or parent is a symlink, resolves outside the canonical approved root, or its safe identity cannot be verified
- **THEN** the adapter refuses the write and handoff rather than writing outside the approved root.

#### Scenario: Parent binding is unavailable or lost
- **WHEN** a deterministic mock reports that the verified capture root's stable parent binding is unavailable or lost before the first mutating transport operation
- **THEN** the adapter prevents file creation, truncation and handoff
- **AND** the first mutating operation must bind the target to the verified root through stable directory handles with no-follow protection or an equivalent platform guarantee.

#### Scenario: Platform safety cannot be established
- **WHEN** the required process or path safety guarantees cannot be verified on Linux, Darwin or Windows
- **THEN** the adapter fails closed and does not claim successful settlement or handoff.

### Requirement: Qualified agy exclusive implementer
The exclusive worker runtime SHALL support an explicitly selected agy implementer only when the exact runtime and role have independently satisfied qualification, and SHALL preserve the existing Codex implementer and its bindings. An omitted implementer selector SHALL default to codex. Synthetic evidence alone SHALL NOT qualify a live host.

#### Scenario: Existing assignment omits the implementer selector
- **WHEN** an otherwise valid existing assignment omits the implementer selector
- **THEN** the runtime selects codex and preserves its existing binding

#### Scenario: Qualified isolated route
- **WHEN** an independently qualified agy route is selected with a valid exclusive assignment
- **THEN** the runtime binds the exact workspace, executable, effective settings and isolated session to the original attempt and enforces the existing containment and claim controls

#### Scenario: Missing qualification
- **WHEN** agy qualification, workspace identity or required containment cannot be verified
- **THEN** the runtime reports the exact blocker and refuses product dispatch

### Requirement: Exclusive output and settlement custody
The runtime SHALL admit agy outputs only after original process-tree settlement and exact-path allowlist verification, and SHALL preserve Driver-only Git and task writes and exclusive worktree claims. Parallel fan-out is not enabled by this change.

#### Scenario: Out-of-scope output
- **WHEN** a settled agy attempt changes a path outside its exact allowlist
- **THEN** the output is rejected and no candidate is admitted

#### Scenario: Unsettled descendant
- **WHEN** the original process tree cannot be proven settled
- **THEN** gates and review do not capture its output and the claim and slot are not released

#### Scenario: Overlapping concurrent assignments
- **WHEN** concurrent workers would have overlapping allowlists or contend for the exclusive worktree
- **THEN** the runtime refuses their concurrent admission

### Requirement: Explicit native Windows Herdr Core implementer

The runtime SHALL admit Core only when a sealed exclusive implementer assignment explicitly selects native Windows PowerShell and a live host-qualified tuple pinning the exact Core executable and version (`hc.exe` 0.1.23 or later) and worker client. It SHALL preserve checkout custody, Driver-only writes and exclusive claims.

#### Scenario: Unsupported or unqualified route
- **WHEN** selection is absent, the exact pinned Core version and worker tuple lack live host qualification, identity is missing or inconsistent, or the host is unsupported
- **THEN** no Windows Core worker receives the request
- **AND** environment hints and Supervisor transport qualification convey no implementer authority.

#### Scenario: Qualified launch keeps prompt private
- **WHEN** a qualified assignment is launched and identity is verified
- **THEN** a single worker receives the request through stdin or an owner-private request file, with no prompt bytes in argv and with `prohibitMultiplexers: true`
- **AND** fresh readbacks bind `coreId`, `coreVersion`, `address`, `created_ms`, `pid`, `dev:ino`, Core session, Herdr workspace, canonical Git worktree and terminal identity to the original attempt
- **AND** Windows canonicalization handles verified short path aliases while refusing symlink and untrusted ownership or ACL paths.

#### Scenario: Stale or incomplete original-attempt readback
- **WHEN** terminal or Core identity changes or native exit and process-tree quiescence cannot be verified
- **THEN** the runtime preserves the active claim and role reservation and refuses output acceptance and replacement launch
- **AND** it performs no cleanup on a terminal whose ownership cannot be verified.

#### Scenario: Bounded authorized native pilot
- **WHEN** the authorized pilot runs against the pinned native Core and client in a disposable owned session
- **THEN** retained evidence ties request delivery, native exit, quiescence and ownership-bound cleanup to the same original attempt
- **AND** cleanup leaves the shared server and unrelated sessions running.

### Requirement: Windows Core package parity

The distributed orchestration and delivery packages SHALL keep shared scripts byte-identical and each package SHALL contain at most 150 files.

#### Scenario: Packaging verification
- **WHEN** package inventory and parity gates inspect the exact candidate
- **THEN** allow 150 files per package, reject 151 and reject any shared-script byte difference even below the warning threshold.

### Requirement: Consistent observation of Linux supervisor records

The Linux supervisor observer SHALL finish each read before starting the next, in reverse causal publication order. It SHALL preserve fail-closed validation of required predecessor records and the original attempt's binding and process identity.

#### Scenario: Valid publication advances during an observation

- **WHEN** the Linux supervisor publishes records in causal order while startup or recovery is being observed
- **THEN** the observer reads settlement, resumption, wait, session, delivery, worker, and supervisor state sequentially in that order
- **AND** publication timing alone cannot cause a visible record to be reported without a required predecessor
- **AND** a record published after its own read can be observed on a subsequent poll.

#### Scenario: Required predecessor is absent

- **WHEN** sealed state includes a worker without its supervisor, a wait without its session, a resumption without its wait, or a settlement without its worker
- **THEN** the observer rejects that state with the applicable integrity diagnostic.

#### Scenario: Published state is invalid or belongs to another attempt

- **WHEN** a published record fails sealed-state validation or its binding, process identity, native session, wait, resolution, or settlement check
- **THEN** the observer rejects the state before it can establish a verified launch, operator wait, or settlement.

### Requirement: Supervisor directory and spawn intent validation

The supervisor SHALL accept only absolute, normalized string directory paths equal to their strict real path and free of ASCII controls including DEL. It SHALL verify the complete spawn intent against the caller's SHA-256 digest. It SHALL omit hardcoded root containment because hosts configure `recordsRoot` independently and tests use temporary directories.

#### Scenario: Windows Core directory substitution

- **WHEN** Windows Core accepts a directory
- **THEN** it SHALL snapshot a non-reparse directory with lstat and require the same directory identity and type without reparse attributes before each read of `core-spawn.json`, `core-request.json` or `core-cancel.json` and immediately before renaming the settlement to `core-settlement.json`
- **AND** it SHALL reject the affected operation if verification fails.

#### Scenario: POSIX spawn file admission

- **WHEN** POSIX opens `spawn.json` or `core-spawn.json` relative to the verified directory descriptor
- **THEN** it SHALL open read-only, nonblocking and without following links, require a regular file with one link and a size of at most 1 MiB via fstat, and read at most 1 MiB plus one byte
- **AND** it SHALL reject any length mismatch before checking the digest.
