---
metadata_version: 1
artifact: spec
capability: release-train-supervision
---
# release-train-supervision Specification

## Purpose
Recover authorized Driver dispatch and monitoring across Supervisor sessions with verified worktrees and portable wiki handoffs.

## Requirements

### Requirement: Reconcile a fresh session
Supervisor SHALL read vault hot.md/_meta/voice.md/private _meta/local.md/selected project notes and brief; check wiki/repo reciprocity before reverse pointers; reconcile exact change/phase/worktree/Driver via live Git/GitHub pre-governance
#### Scenario: Existing Driver
- WHEN pane/checkout/phase match active Driver
- THEN resume; no duplicate
#### Scenario: Stale context
- WHEN missing project/host context or record ID conflicts with reciprocity/live checkout/pane
- THEN read-only; persistent conflict bars writes/launch

### Requirement: Verify an authorized Driver launch
Supervisor SHALL verify phase grant/worktree/selected-pane delivery; configured auth only; reconcile uncertainty pre-retry
#### Scenario: Worktree dispatch
- WHEN proved phase grant/dedicated worktree
- THEN launch/relay bound Driver; SSH agent init only as approved setup needs; check expected cwd/session/request; no host config/auth in tracked wiki
#### Scenario: Unproved delivery
- WHEN launch/delivery/monitoring unproved
- THEN assume no start; no duplicates; keep proved recovery facts

### Requirement: Maintain reactive monitoring
Supervisor SHALL arm launch/unblock one-shot; check bound Driver/repo on wake, rearm while active; custody until verified completion/governance stop
#### Scenario: Routine progress
- WHEN active or recoverable in-scope failure
- THEN diagnose internally, report progress, rearm pre-yield
#### Scenario: Monitoring failure
- WHEN active Driver can't attach to intended timer
- THEN keep session; use proved in-session monitor; escalate if none

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions; numbered Decision Cards for material scope/authority/budget/safety or unresolved proof conflicts. One authorized wiki writer SHALL record/read back selected brief checkpoint
#### Scenario: Authority pending
- WHEN Driver needs phase authority
- THEN exact ID/evidence, numbered choices (recommendation first); keep unused grant; log stage/observed HEAD/next action
#### Scenario: Completion
- WHEN authorized cleanup readback matches
- THEN stop timer; log completion/next action in dashboard source brief
#### Scenario: Interrupted checkpoint
- WHEN interrupted write conflicts with authoritative phase/evidence
- THEN reconcile brief pre-dispatch; keep unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
Supervisor reference SHALL cover in-grant local verifier trust triage & targeted PR-fix delta review
#### Scenario: Verifier finding
- WHEN local verifier finding assessed
- THEN Local-CLI Trust-Boundary Filter: logic/integrity/custody defects vs out-of-model remote trust objections; keep evidence/disposition authority; fix genuine defects with regression tests; objections can't clear them
#### Scenario: Packet spillover
- WHEN scoped PR-fix review may need two delta packets
- THEN show ≤2-packet request under original scoped grant/cap/review/finish rules; keep exact scope/spend reservation/proof/separate retry authority

### Requirement: Explicit Orca adapter binding
Supervisor SHALL select Orca explicitly, verify exe/runtime pre-action. Env/labels aid discovery only. Honor native rules: case-insensitive Windows Path/PATHEXT
#### Scenario: Conflicting hints
- WHEN competing Orca/Herdr hints, no binding
- THEN bar sends/implicit selection
#### Scenario: Screen reader collision
- WHEN Orca resolves to screen reader
- THEN refuse; read-only only
#### Scenario: Windows resolution
- WHEN Windows: valid Path exe or absolute literal override with spaces
- THEN resolve natively; reject override args/metacharacters/controls/missing exe

### Requirement: Bound Driver requests and recovery
Orca SHALL bind exact worktree/runtime/native session/phase/request to grant; reconcile ambiguity/staleness pre-resend/relaunch; journal/grant bind original literal request SHA-256
#### Scenario: Uncertain submission
- WHEN failed submission/uncertain acceptance
- THEN reconcile same possibly live request via native proof; no blind duplicate. Retry only with supported --retry-request, verified original ID/literal bytes
#### Scenario: Stale runtime/handle
- WHEN stale handle/changed runtime ID
- THEN rediscover; prove same Driver owns handle pre-send; stop on doubt/conflict
#### Scenario: Input acknowledged
- WHEN Orca 1.4.251 terminal-send confirms original request ID
- THEN nested send/mutation classification; keep provider/warnings, distinguish input_accepted/turn_started; phase acceptance needs matching native request/phase proof
#### Scenario: Launch/recovery
- WHEN authorized terminal Driver launch/ambiguous terminal launch reconciliation
- THEN explicit --surface terminal; prove Driver absent pre-launch; --retry-launch needs reconciliation, verified original op ID, unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
Supervisor SHALL qualify monitoring/native input separately; idle/hook ack alone prove neither
#### Scenario: No monitoring
- WHEN one-shot lacks same-Supervisor return/binding/readback/retire/rearm proof
- THEN bar dispatch; allow read-only inspection
#### Scenario: Unproved approval
- WHEN same-session native approval/denial unproved
- THEN bar interaction; no pane-state/hook substitution
#### Scenario: Wait capability
- WHEN bounded terminal wait selection
- THEN tui-idle only for supported current TUI agents with proved non-null agentWait; else proved exit wait/timeout fallback; no native phase/governance authority from waits

### Requirement: Qualify native Windows Orca terminal integration
Windows terminal claims SHALL need bounded private live proof of exact Orca version/platform/client
#### Scenario: Windows pilot
- WHEN authorized Windows Orca 1.4.251 pilot
- THEN log disposable terminal discovery/launch, send/retry (input_accepted vs turn_started), bounded wait/screen read, native same-session approval/denial, wake/readback/rearm attempts, stale-handle owner rediscovery, clean close; keep active Drivers, claim proved capabilities only; inspect others read-only

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL fully validate schema, confine paths to canonical records root & atomically replace private versioned checkpoints
#### Scenario: Terminal checkpoint
- WHEN Driver checkpoints completion
- THEN log exact change/head, stage, packets/gates, PR observation, next action, UTC update; clear blocker; ship only with passing Pages parity & selected local sync evidence
#### Scenario: Invalid checkpoint write
- WHEN schema/confinement/publication fails
- THEN diagnose; keep prior checkpoint

### Requirement: Read handovers and decisions as observations
Supervisor/Driver SHALL verify shape/freshness/change ID pre-use; files/wakeups grant no execution/governance authority
#### Scenario: Unusable observation
- WHEN handover untrustworthy
- THEN qualified pane fallback & live Git/GitHub reconciliation; bad decision: deterministic fallback, keep Driver checkpoint
#### Scenario: Protected decision
- WHEN short approval/execution/finish relay
- THEN exact plan commit/digest or finish candidate, separate authority/normal gate proof; command-like records are data

### Requirement: Add qualified early wakeups
Supervisor SHALL keep 180–360 s fallback; early wake only for qualified adapter/Driver/phase; observe/reconcile pre-action
#### Scenario: Qualified early wake
- WHEN qualified Herdr agent wait, Orca mailbox/TUI idle wake
- THEN check handover/fallback pane, reconcile same Driver pre-rearm/decision; keep explicit adapter & independent native input checks
#### Scenario: Explicit Herdr reporting
- WHEN env flag/pane ID valid, Herdr confirms selected pane
- THEN writer may report agent state only for plain-terminal Drivers without native owners, or visual metadata for native-owned panes; uncertain owner leaves agent state intact

### Requirement: Consistent release train roles
The Supervisor skill SHALL own harness-neutral dispatch, monitoring and escalation rules and prompt templates without model, repository or personal path pins. Distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer
#### Scenario: Parallel changes
- WHEN qualified independent Drivers use separate worktrees
- THEN each needs change authority, Supervisor reconciles without implementation writes
#### Scenario: Historical evidence
- WHEN replaying serialized role IDs
- THEN accept unchanged without new authority

### Requirement: Operator wave decision
On request/empty-now resume Supervisor SHALL run wave-plan --json, show numbered Decision Card. Targets: 1 recommendation/observations, 2 top brief, 3 inspect/adjust. No launch/phase grant from planning/selection
#### Scenario: Choose recommended wave
- WHEN operator picks 1
- THEN recheck live evidence/confirmation/phase grants pre-dispatch
#### Scenario: No safe wave
- WHEN sequential recommendation
- THEN show fallback/exact blocker; no unsafe launch
#### Scenario: Excluded overlap
- WHEN A/B qualify; C overlaps A
- THEN option 1 lists A/B & C's blocker
#### Scenario: No target
- WHEN Next empty/blocked
- THEN reason; inspect only

### Requirement: Bounded revocable Wave-Train grant
Auto-continuation SHALL need explicit valid Wave-Train grant binding max_waves/max_wall_hours/kill-switch pause file/auto_promote_loop_improvements. Track use/expiry; recheck grant/phase authority pre-launch
#### Scenario: Continuation denied
- WHEN absent/invalid/expired/spent grant, pause file, goal/scope/invariant drift, CI failure or security finding
- THEN recap wave; no successor

### Requirement: Exclusive wave claim
Train SHALL reconcile uncertain launches first and claim each wave durably, exclusively and atomically before dispatch. ≤1 successor per claim. POSIX sync requires the same canonical directory. Review SHALL hash only stable regular Git configs up to 1 MiB.
#### Scenario: Final-wave race
- WHEN two continuations vie for last wave
- THEN one durable winner; claimant alone may dispatch once
#### Scenario: Lost acknowledgement
- WHEN dispatch ack lost
- THEN hold claim. Block until actual launch reconciled

### Requirement: Fresh Supervisor rotation
After independent adapter qualification and live reconciliation, the successor SHALL use a fresh Supervisor session with only the compact, structured, verified handover. Core, standalone Herdr, Orca and Antigravity routes require separate proof.
#### Scenario: Adapter rotation
- **WHEN** an authorized successor uses a proved documented route
- **THEN** apply the fresh-session handover rule with no resume, continue, compaction, or hidden background conversation rotation.
#### Scenario: Adapter unavailable
- **WHEN** the adapter or handover is unproved
- **THEN** record the stop and leave the predecessor running.
#### Scenario: Core and standalone attachment
- **WHEN** `--adapter herdr-core` selects a verified Core attachment, or Core is the only supported runtime verified during implicit selection
- **THEN** use `hc` for launch, observation and cleanup.
- **AND** implicit ambiguous selection stops before launch. Explicit standalone Herdr and Orca use their existing routes and guards.

### Requirement: Feedback cannot change governance
Supervisor SHALL keep governance observations human-required, hints provisional/advisory. Promotions need full charter/independent review/CI/security. Recommended safe reversible default only in grant absent goal/scope/hard invariant/spend-cap drift. One-line action/authority/rationale log. Governance gates need Decision Cards. Adopted trains run Friction Miner
#### Scenario: Governance without stop
- WHEN miner sees potential hard-governance improvement without stop
- THEN log human-required Later observation; authorized safe waves may proceed without adopting it
#### Scenario: Operational hint
- WHEN miner finds operational speedup
- THEN provisional handover hint/Later candidate; keep all gates
#### Scenario: Wave retrospective
- WHEN any wave ends (manual too)
- THEN Supervisor reviews all seven: speed/critical path, avoidable roundtrips/rework, token/context/session-rotation efficiency, surprises/footguns, headroom/cap pressure, needless human interruptions, overhaul/reprioritization

### Requirement: Controlled improvement promotion
Train SHALL gate Later operational promotion on auto_promote_loop_improvements; keep governance/charter/independent review/CI/security gates
#### Scenario: Promotion disabled
- WHEN eligible mined operational candidate; auto-promotion off
- THEN keep in Later for manual promotion
#### Scenario: Promotion enabled
- WHEN eligible mined operational candidate; auto-promotion on
- THEN autopromote only with all governance gates

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit wave-train with optional project/bounded overrides. Plain invocation: manual single-decision, no train grant
#### Scenario: Explicit defaults
- WHEN adopted `wave-train [<project>]` via `/release-train-supervisor` or `$release-train-supervisor`
- THEN default ≤3 waves/6 wall hours/operational auto-promotion/wave-train.pause in verified private records root; allow valid overrides; verify bounded revocable grant/separate phase grant pre-dispatch
#### Scenario: Plain resume
- WHEN invoked without arguments
- THEN manual resume/Decision Card; no train grant
#### Scenario: Explicit overrides
- WHEN valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply project bounds; honor explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN bad values (e.g. auto-promote=flase), duplicate/conflicting flags or unknown keys
- THEN reject pre-dispatch

### Requirement: Resolve train context before authority
Pre-grant/pause path Supervisor SHALL verify context, resolve unambiguous project/vault/private records root & verify repo reciprocity for explicit/auto selection. Ambiguity: manual Decision Card, no launch/promotion
#### Scenario: One eligible project
- WHEN one non-wiki project in proved vault, none named
- THEN may select only on reciprocal repo proof
#### Scenario: Explicit project
- WHEN operator names eligible project in proved vault with several non-wiki projects
- THEN verify reciprocity pre-selection
#### Scenario: Stale association
- WHEN selected project's repo reciprocity unconfirmed
- THEN ambiguity gate pre-grant/pause path
#### Scenario: Ambiguous context
- WHEN project/vault/pause root missing/conflicting/ambiguous incl. multiple eligible unselected projects
- THEN apply ambiguity gate; infer no train or dispatch

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL keep bounds/live checks/recap/qualified fresh sessions/valid grants/pause conventions/structured startup handover
#### Scenario: Start/continue train
- WHEN context/authority proved
- THEN wave-plan --emit-handover; pre-dispatch check pause file/live proof/exclusive claim/separate phase grant; wave-recap at exit; fresh qualified Supervisor pre-successor
#### Scenario: Stop or governance
- WHEN pause file, expired/spent bounds, goal/scope/invariant drift, CI/security failure or unresolved evidence
- THEN halt pre-dispatch; human governance; promote only eligible operations with flag/all delivery gates
#### Scenario: Existing grant
- WHEN valid long-form `pause-<id>` grant
- THEN keep original bounds/pause path

### Requirement: Preserve atomic wave custody across operating systems
Linux/macOS/native Windows claims/settlement SHALL use exclusive hard links; Linux/macOS require POSIX dir durability
#### Scenario: Windows claim race
- WHEN two claims for one successor on supported Windows FS
- THEN one wins; only owner settles; no POSIX dir fsync on Windows
#### Scenario: POSIX sync failure
- WHEN required Linux/macOS dir sync fails
- THEN report failure; keep original claim ID to reconcile

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoints SHALL retry transient EPERM/EBUSY/EACCES with fixed bounds, stay atomic
#### Scenario: Busy checkpoint
- WHEN process briefly blocks replace
- THEN old or complete new checkpoint; report persistent failure, claim no publication

### Requirement: Accept exact Driver planning evidence on native Windows
Native Windows freeze SHALL use guarded OpenSpec proposal & Linux/macOS exact inventory/checks
#### Scenario: Windows planning paths
- WHEN native status/apply: exact validated plan files in registered Windows worktree
- THEN plan-only freeze via kept repo-relative inventory; refuse stray paths/changed hashes or modes

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL cover one clone's disjoint linked worktrees under one Supervisor & runtime isolation
#### Scenario: Concurrent runtimes
- WHEN concurrent runtimes/same-rev A/B tests
- THEN separate clone/records/cache roots/scratch vault/local custody per run; coordinate via proved Git/GitHub

### Requirement: Transport qualified Driver prompts safely
Supervisor SHALL bind adapter/change/worktree/grant, keep long/multiline briefs private, send one safely quoted ≤500-char pointer. Verify settled terminal/linked worktree pre-reuse
#### Scenario: Brief metacharacters
- WHEN qualified multiline Orca/Herdr prompt has dollars/quotes
- THEN recover full private change prompt; send one bounded literal pointer with same retry ID
#### Scenario: Settled terminal reuse
- WHEN registration/terminal/prior dispatch settlement match authorized linked worktree
- THEN --terminal only with proved matching registration
#### Scenario: Orca linked-worktree launch
- WHEN fresh launch or settled reuse in bound linked worktree
- THEN omit creation args --repo/--name; --agent fresh, --terminal settled reuse
#### Scenario: Reply or send
- WHEN Supervisor replies/sends worker mail
- THEN bind reply to original message/run, send to run/destination/dispatch/subject; qualified commands/literal bodies

### Requirement: Guard Codex Driver startup
Qualified Codex argv launches SHALL default to check_for_update_on_startup=false with supported explicit overrides. Reject Windows private config/records attachments. Orca 1.4.251: report missing argv passthrough, use host config or separately qualified argv launcher
#### Scenario: Private attachment
- WHEN Codex attaches owner-private root/overlap
- THEN reject pre-spawn/custody mutation
#### Scenario: Startup default
- WHEN qualified Windows/macOS/Linux argv launch
- THEN default -c check_for_update_on_startup=false unless supported explicit override
#### Scenario: Orca without argv passthrough
- WHEN qualified Orca 1.4.251 launches Codex Driver
- THEN omit native Codex startup args; report limit/alternatives above

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use proved descriptors, reject redirected/non-regular records, publish privately/atomically, keep records on failure
#### Scenario: File identity drift
- WHEN path redirects/mismatches proved open record
- THEN reject read/replacement

### Requirement: Retire owned Driver assets in order
Supervisor SHALL stop worker, settle terminal & remove only verified owned clean worktree via selected runtime. Reconcile completed steps on retry; keep uncertain/modified assets
#### Scenario: Orca Windows teardown
- WHEN eligible Orca retirement retry finds completed step
- THEN apply teardown order via Orca; verify Orca/Git absence
#### Scenario: Herdr Core/Git teardown
- WHEN explicit Herdr Core/proved non-Orca Git-only route
- THEN Core retires owned terminal if relevant; verify Git worktree removal; quarantine eligible scratch privately; keep dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scans; settle all exact-head PR checks pre-closeout. Authorized squash SHALL use configured email only if proved against authenticated GitHub account
#### Scenario: Linked-worktree scanner failure
- WHEN aikido_scan_paths exits 2 with established linked-worktree diagnostic
- THEN qualified OpenGrep, same approved checkout/scope; keep actual backend/result; surface other failures; actionable findings
#### Scenario: Late review or invalid email
- WHEN exact-head Aikido Security: Deep Review absent/pending, HEAD drift or Git email unverified
- THEN withhold ready squash args; authorized closeout with passing exact-head checks/proved configured email: separate --author-email arg pair

### Requirement: Surface companion scope drift before freeze
Pre-freeze Supervisor SHALL compare PROJECT.md companions/literal repo skill inventory vs scope/parallel ownership
#### Scenario: Omitted companion
- WHEN test/source pin needs omitted companion
- THEN report path/evidence/disposition pre-freeze; bar unresolved scope/ownership conflicts; keep plan/grant

### Requirement: Bound phase brief and terminal prompt
Supervisor SHALL dispatch via private disk-backed brief & bounded trigger
#### Scenario: Dispatch
- WHEN authority/custody/transport pass
- THEN four blocks: goal, exact scope/companions, constraints/token caps, exact checks; prefer ≤300 chars, cap at 500/qualified limit

### Requirement: Bound iterative verification output
Guidance SHALL need targeted iteration checks, all final-candidate gates & full evidence with bounded output
#### Scenario: Noisy check
- WHEN verbose output
- THEN keep output/status, show excerpts/log path; need exact-head gates/independent review

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL post discoverable Antigravity/Codex/Claude Code/Grok/mcode efficiency guidance separating advisory thresholds/supported controls.
#### Scenario: Select controls
- WHEN version-specific
- THEN verify support; honor config/grant pins/admission, keep qualified fallback
#### Scenario: Package gates
- WHEN packaging
- THEN check discovery/links/version pins/≤50 files/Hermes safe parity (zero additions)
#### Scenario: mcode
- WHEN operator requests read-only advice
- THEN standalone mcode exec --permission smart (lightweight or isolated profile with empty mcp.json), Windows stdin via mcode.cmd/node cli.js. Never --permission off, host.json, run-readonly-review.mjs or mcode exec review

### Requirement: Order wave publication
For N≥2 Supervisor SHALL publish in order & reconcile one protected archive after all merges
#### Scenario: Wave closeout
- WHEN wave candidates ready
- THEN rebase on proved target; renew exact-head gates/review; publish with `Refs #<issue>`; verify merge pre-advance. Need batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA, per-member acceptance

### Requirement: Serialized repository integration
Refinery SHALL hold one private claim/repo; normal release needs clean rebase with approved companions, exact-head gates/merge evidence/green main CI. Claimant/authorized operator may abandon active claim with logged reason
#### Scenario: A candidate tries to advance
- WHEN another candidate holds claim or evidence missing/invalid
- THEN bar advance/normal release; keep claim

### Requirement: Measured improvement admission
Heartbeat advice SHALL pass existing grant/custody/governance/dispatch. Supervisor SHALL bind metric/baseline/target pre-promotion; recommend merge only on comparable measurement/passing regression gates
#### Scenario: An improvement misses its target
- WHEN comparable evidence misses target or shows regression
- THEN halt promotion; revert/close within authority

### Requirement: Async governance decisions
Supervisor SHALL keep pending Decision Cards private/atomic, need exact active card/allowed code & bar Wave-Train claims until resolved. Optional Hermes supervision needs live qualification & preserves Direct-CLI review
#### Scenario: An async reply is absent or invalid
- WHEN notification failure or unknown/expired/replayed/mismatched reply
- THEN no bridge approval; card stays pending
#### Scenario: The operator returns a verified reply
- WHEN exact pending card & bound option proved
- THEN record selection once; existing phase grants govern

### Requirement: Independent wave drift review
Closeout SHALL assign one fresh read-only Direct-CLI reviewer per requested capability within grants/auto caps.
#### Scenario: Compare shipped behavior
- WHEN given canonical spec & code/docs
- THEN verify repo-relative spec-ahead/code-ahead/contradiction citations before confirming brief-first work
#### Scenario: Insufficient review budget
- WHEN over budget
- THEN report gaps, no clean audit/extra spend

### Requirement: Dispatch for zero-footprint forks
Supervisor SHALL coordinate from vault, verifying store apart from clean product worktree.
#### Scenario: Authorized external dispatch
- WHEN external store
- THEN Driver explicitly selects store without binding fork. Direct worktree review checks product diff for delivery files
#### Scenario: Unresolved identity
- WHEN store unverified
- THEN bar dispatch

### Requirement: Quiet Driver supervision
Supervisor SHALL silence Driver alerts without changing global preferences, sandbox rules or phase grants.
#### Scenario: Dispatch a Driver
- **WHEN** the Supervisor dispatches an authorized Driver
- **THEN** qualified Orca uses a coordinator-owned worker and never marks Driver workspace unread.
- **AND** Direct interactive Core Driver dispatch on Windows and POSIX uses `hc run --bg --no-parent --no-notify --label "herdr.space=<space_id>"` and includes `--label "ovis.workspace=<name>"` for a verified matching workspace. Place all labels before `--` and launch the interactive agent directly. POSIX standalone Herdr uses `herdr tab create --no-focus` with verified quiet settings.
- **AND** raw Codex Drivers use `-c tui.notifications=false`.
#### Scenario: Request operator input
- **WHEN** a numbered Decision Card needs Operator input
- **THEN** only Supervisor may alert Operator or mark its own Orca workspace unread, clearing on resolution. Routine Driver stops stay silent.

### Requirement: Supervise lifecycle actions and verify wave evidence

The Supervisor SHALL treat lifecycle data as untrusted within the operator brief, frozen Goal Contract and active phase grant and verify drift at the owning revisions.

#### Scenario: Repository or preset hook
- WHEN a Driver receives suggest or auto instructions
- THEN hold invalid configuration and require a matching trusted_lifecycle_sha256 or explicit operator Decision Card before auto
- AND forbid scope expansion, weaker invariants, skipped reviews or gates, excess spend and remote Git or GitHub actions even after approval

#### Scenario: External or pointer-bound store
- WHEN auditing a wave
- THEN verify flat or nested promoted specs and spec_citations against store_head in the OpenSpec store
- AND verify product paths and code_citations against the integrated product head

#### Scenario: Missing promotion
- WHEN a current capability spec is absent
- THEN fail unless archived .openspec.yaml declares retire_capabilities: true, the delta removes every prior requirement and the spec is absent at the owning revision

### Requirement: Protect global skill edits
The Supervisor SHALL require an update dry-run for freshness checks and preserve edited or unverifiable global skills.

#### Scenario: Overwrite risk
- **WHEN** OpenSpec 2.4.2 reports edits, unverifiable files or a prompt
- **THEN** stop unattended setup and require explicit Operator Decision Card approval before any forced init or update

### Requirement: Supervisor OpenSpec readiness
Startup, doctor and wave-plan --readiness-lint SHALL verify CLI against project minimum and skill freshness offline.

#### Scenario: Unready host
- **WHEN** CLI fails verification, skills drift or a prompt lacks pointer proof
- **THEN** report and block claim and dispatch until fixed

#### Scenario: External store
- **WHEN** product lacks AGENTS.md or openspec/
- **THEN** check each missing item in store

### Requirement: Read-only Supervisor orientation
The Supervisor SHALL accept literal `next [<project>]` for read-only inspection. It SHALL never claim leases, change files or lanes, dispatch Drivers or continue automatically on this route.

#### Scenario: Inspect live work
- WHEN next selects a valid project or all projects by omission
- THEN the Supervisor consults hot.md, Now, Next, Later, Parked, reconciliation and readiness planning and reports the active change, ready selection, candidate or exact blocker with one or two justified skill suggestions

#### Scenario: Malformed request
- WHEN next includes an invalid project, override or extra token
- THEN validation fails with usage before any action

### Requirement: Operator-directed backlog revisit

The Supervisor SHALL accept literal `revisit` with at most one valid project and no overrides. It SHALL begin with the read-only brief audit and readiness-linted wave plan.

#### Scenario: Review one card

- **WHEN** the operator requests a revisit
- **THEN** one numbered Backlog Revisit Card groups drop or supersede, promote or defer and reprioritize or re-sequence decisions with a parallel or sequential preview
- **AND** only approved items may be applied through wiki helpers with strict verification and repository commit controls
- **AND** the Supervisor stops without dispatching

#### Scenario: Reject ambiguous requests

- **WHEN** extra arguments, invalid project names or flags accompany revisit
- **THEN** parsing fails without effects on any train, claim or brief

### Requirement: Budget rotation planning for readiness checks
Rotation SHALL give each wave-plan invocation at least the full sequential OpenSpec readiness budget per selected project plus overhead, and preserve a safe diagnostic if the outer deadline expires.
#### Scenario: Rotation planning on multiple projects
- **WHEN** rotation prepares the handover, resolves the pointer, or diagnoses an empty or blocked recommendation
- **THEN** each call allows all four 15-second readiness checks per selected project plus bounded overhead, including all-project selection.
#### Scenario: Timeout with empty stderr
- **WHEN** a wave-plan subprocess times out without writing stderr
- **THEN** surface the subcommand and effective timeout in milliseconds, omit raw executable paths, and leave the predecessor running.

### Requirement: Assign verification gates before integration

The Supervisor SHALL validate and format a two-tier manifest covering every declared project and change gate exactly once without relaxing sandbox or prompt safeguards.

#### Scenario: Mixed gate ownership
- **WHEN** a brief requires build, lint, typecheck, unit tests, static validation, Playwright E2E, visual WCAG checks and preview smoke tests
- **THEN** the Driver receives the first five as sandbox checks without loopback binds and the last three as Supervisor-only host checks
- **AND** the Supervisor runs host checks in parallel with independent review on the exact clean Driver worktree HEAD

#### Scenario: Unsafe or incomplete manifest
- **WHEN** a gate is omitted, duplicated, unknown, unsafe to render or requires a listener in the Driver tier
- **THEN** reject dispatch without issuing a trigger or widening workspace-write

#### Scenario: Fix before publication
- **WHEN** a required host result is absent, stale or unsuccessful
- **THEN** block push and merge
- **AND** bundle host E2E and WCAG failures with Stage 1 and Stage 2 independent review findings in one authorized pre-merge Driver fix turn
- **AND** after any revision change require fresh Driver gates, host passes and independent review for the new HEAD

### Requirement: Attribute CI failures to exact revisions

The Supervisor SHALL compare candidate and integrated results separately against reproducible evidence at the pinned base under equivalent gate conditions.

#### Scenario: Mixed failures
- **WHEN** either head has a new failing ID or changed or worsened failure, even among unchanged failures
- **THEN** block integration or further advancement regardless of scope, debt policy or total failure count

#### Scenario: Eligible existing defect
- **WHEN** the same test ID, spec path and line, failure signature and severity reproduce on the exact base outside scope_paths and policy permits deferral
- **THEN** require a briefs/later/ defect or explicit operator disposition identifying the base SHA, failing IDs and spec lines before deferral
- **AND** retain failures and mandatory gates. Debt permits completion only under adopted gate policy
- **AND** until main CI is green, block normal Refinery release and Wave-Train continuation. Logged operator abandonment ends only the claim

#### Scenario: Unproven exception
- **WHEN** a head failure overlaps scope, evidence is incomplete or incomparable, or permission or recorded disposition is missing
- **THEN** hold advancement without inferring debt from a red base job

### Requirement: Wave-Train preflight
`--preflight` SHALL report PROJECT.md merge_authority, private 0700 RECORDS_ROOT, grant.json validity and _meta/local.md binding together in text or JSON without writes or dispatch.

#### Scenario: Multiple blockers
- WHEN storage is missing or unsafe and the binding is missing
- THEN fail with redacted remedies for every failed or blocked check and leave the grant unread.

#### Scenario: Ready
- WHEN all four checks pass, including claim and decision root matching
- THEN exit zero without granting authority or skipping startup checks.

### Requirement: Bound candidate metadata validation independently

When OpenSpec checks are enabled, the candidate gate SHALL run full issue-required metadata validation with a 60,000 ms default timeout for that check alone.

#### Scenario: Slow valid checkout

- **WHEN** validation succeeds after 20 seconds and before 60 seconds with no timeout override
- **THEN** the candidate reports `openspec_metadata` as passed

#### Scenario: Explicit timeout

- **WHEN** the operator supplies a valid `--timeout-ms` and metadata validation exceeds it
- **THEN** the gate fails `openspec_metadata` and reports the requested deadline

#### Scenario: Missing issue

- **WHEN** an active proposal lacks its required issue
- **THEN** metadata validation still fails the candidate and identifies the violation

### Requirement: Preserve archive scope with linked dependencies

Supervisor guidance SHALL retain archive scope checks while allowing the repository's ignored dependency link.

#### Scenario: Prepare a clean archive worktree

- **WHEN** primary dependencies are available
- **THEN** the guide documents automatic linking and `--link-node-modules` to require it
- **AND** it keeps unrelated changes out of archive scope without requiring the link to be disabled

### Requirement: Private opt-in for framework feedback

The Supervisor SHALL preserve the seven-question retrospective, Friction Miner and retained recap before successors. It SHALL classify findings as project-local or reusable framework feedback. External writes and pane notifications each MUST have explicit Wave-Train grant coverage and a verified private binding in gitignored `_meta/local.md` under `## Upstream Framework Feedback Binding (Private)` with `skills_wiki_root`, `skills_project_key`, `skills_herdr_match` and `skills_lane: later`.

#### Scenario: Missing opt-in
- **WHEN** the binding is absent, incomplete, tracked or selects another lane, or neither action is authorized
- **THEN** the Supervisor keeps the recap local without writing upstream or sending a message

#### Scenario: Mixed findings with write permission only
- **WHEN** a wave identifies a project configuration error and a reusable tooling defect and only external Later intake is granted
- **THEN** only the sanitized tooling finding is eligible for upstream intake
- **AND** the Supervisor records any new relative path as unnotified without sending

### Requirement: Deduplicated Later intake

Before minting, the Supervisor SHALL compare each eligible finding against the bound project's `briefs/{now,next,later,shipped}/` and the current batch by slug or normalized friction ID or hash. It MUST exclude machine-local paths, usernames, secrets and private identifiers from tracked records, briefs and messages. It SHALL use `wiki.mjs brief-new` for Later only and run the target vault's strict wiki check after creation.

#### Scenario: Upstream custody after intake
- **WHEN** a Later brief has been created
- **THEN** the downstream Supervisor MUST NOT commit or push the external vault or edit upstream product code
- **AND** upstream review, promotion and execution SHALL remain with the upstream Supervisor under its own grants.

#### Scenario: Replay after a move or rename
- **WHEN** a slug matches a Now brief or a renamed Shipped brief has the same normalized friction identity
- **THEN** the Supervisor skips that finding and sends nothing for it

#### Scenario: Strict check fails
- **WHEN** the strict check fails after creating a novel Later brief
- **THEN** the Supervisor retains the relative path and failure for reconciliation and sends no success handoff

### Requirement: Live nonblocking Herdr notification

For a successful batch with notification authority, the Supervisor SHALL use fresh `hc ls --json` matches for `skills_herdr_match`, exclude finished panes, prefer live `sup-*` Supervisors over Drivers and never hardcode terminal addresses. It SHALL send at most one concise `hc send` with only the fields in the handoff scenario and resume local work without waiting for acknowledgement, subject to existing local gates. Handoffs and unnotified records MUST exclude machine-local paths and usernames.

#### Scenario: Two new briefs and several roles
- **WHEN** two new briefs pass strict validation and a live matching Supervisor, a live Driver and a finished Supervisor appear
- **THEN** one combined informational handoff goes to the live Supervisor and local work resumes immediately

#### Scenario: Handoff for a validated batch
- **WHEN** the Supervisor sends a handoff for a validated batch
- **THEN** the handoff contains only newly created vault-relative brief paths, the `wiki-check --strict` result, the status `uncommitted, awaiting upstream custody` and the optional identifier allowed for linked vault worktrees

#### Scenario: Rotation or delivery uncertainty
- **WHEN** a validated batch remains unnotified because no unique authorized live target remains or sending fails
- **THEN** the wave record lists the unnotified vault-relative brief paths, the reason and the status `uncommitted, awaiting upstream custody`
- **AND** the Supervisor continues the local Wave-Train without polling, retrying or blocking on the pane

#### Scenario: Intake in a linked vault worktree
- **WHEN** newly created briefs are in a linked vault worktree
- **THEN** the handoff and any unnotified record may include a non-private worktree label or branch name alongside the relative paths

### Requirement: Audit bounded extensions across rotations

For an active verified grant with explicit extension authority, the Supervisor SHALL atomically record increments in private `wave-train-extensions.json` once per full change ID across grants and UTC dates. Defaults are three waves and three hours with independent daily UTC caps of twelve each per canonical claim `directory`. The ledger, `wave-train.pause` and configured pause file SHALL use that directory only.

#### Scenario: Mismatched extension root

- **WHEN** a caller supplies a different extension root, even a valid separate decision records root
- **THEN** refuse the request before reading or writing an alternate ledger

#### Scenario: Concurrent requests and replay

- **WHEN** two operators submit the same change ID concurrently and a successor retries after UTC midnight
- **THEN** at most one entry and one increment survive, an identical replay adds nothing and conflicting terms are refused

#### Scenario: Daily limits and rollover

- **WHEN** four distinct default increments have been recorded in one UTC day
- **THEN** another increment that day is refused, a fresh ID may qualify the next day and prior entries remain auditable

#### Scenario: Pause or invalid accounting

- **WHEN** `wave-train.pause` or the grant's configured pause exists, the grant is revoked or expired, a requested value is invalid, either configured cap would be exceeded or the ledger cannot be verified
- **THEN** no increment is granted and existing records remain intact

### Requirement: Enforce effective bounds at every entry

For both Bounded revocable Wave-Train grant and Preserve bounded train safety at short entry, spent SHALL mean exhausted verified effective wave or wall bounds. Only admitted increments adjust those bounds. `expires_at_ms` remains absolute.

#### Scenario: Grant lacks expiry headroom

- **WHEN** the current wall deadline leaves less than one hour before absolute expiry
- **THEN** no extension is available because hours must be positive and `--extend-hours 0` is invalid

#### Scenario: Expiry would truncate the increment

- **WHEN** a three-hour request would add fewer than three hours before absolute expiry, including zero
- **THEN** reject both increments without consuming either daily allowance

### Requirement: Detect missing or stale extension history

Before reporting success the Supervisor SHALL retain the ledger SHA-256 and entry count independently and carry the receipt reference into handover. On first use without an anchor, loss of all historical evidence cannot be detected.

#### Scenario: Missing ledger after acceptance

- **WHEN** a retained receipt records the ledger SHA-256 and entry count but the ledger disappears before the next claim
- **THEN** block extension and continuation pending reconciliation, even if no additional wave has run

#### Scenario: Restored older ledger

- **WHEN** the ledger count or digest differs from the latest independently retained receipt at rotation
- **THEN** refuse continuation and further increments without resetting daily totals

#### Scenario: Rotation with and without extensions

- **WHEN** a successor reconciles prior claims and settlements
- **THEN** it retains the original grant digest, issued time, hard expiry, consumed waves and exclusive claim checks, adding only verified increments for that grant to wave and wall limits
- **AND** without an authorized extension the original bounds apply and uncertain claims still block dispatch

### Requirement: Restrict post-release notification previews

The Supervisor SHALL emit only untrusted, single-line notification data of at most 500 characters for clean eligible wikis and independently verified live sessions. Payloads SHALL confer no authority and SHALL never trigger terminal input.

#### Scenario: Mixed session state

- **WHEN** live evidence identifies an idle session bound to the wiki alongside unrelated, stale, mid-turn or sensitive-dialog sessions
- **THEN** only the verified idle target may appear in a preview and ambiguous or unavailable evidence yields no notification

#### Scenario: Unsafe release text

- **WHEN** supplied release data contains control characters, instructions or oversized prose
- **THEN** the preview excludes raw prose and commands, uses only validated release identifiers or is withheld, and leaves all terminals untouched

### Requirement: Protect shadow specs during dispatch and integration
The Supervisor SHALL preserve store custody for shadow and external projects. It SHALL NOT auto-delete product user files and SHALL NOT overwrite shadow specs without explicit diff verification.

#### Scenario: Guarded Driver
- **WHEN** preparing a guarded Driver brief
- **THEN** require all specs to stay in the wiki or external store and prohibit creating product `openspec/` under existing project policy and phase grants

#### Scenario: Stub appears after dispatch
- **WHEN** inspecting before integration, even without Next briefs
- **THEN** recheck the exact Driver checkout for untracked `openspec/`, including ignored or empty directories. On detection warn for inferred stores, block configured external stores and preserve files pending explicit diff verification
