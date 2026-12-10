## MODIFIED Requirements

### Requirement: Reconcile a fresh session
Supervisor SHALL read vault `hot.md`, `_meta/voice.md`, private `_meta/local.md` & selected project notes/brief; verify wiki/repo reciprocity before reverse pointers; reconcile exact change/phase/worktree/Driver via live Git/GitHub pre-governance.
#### Scenario: Existing Driver
- WHEN pane/checkout/phase match active Driver
- THEN resume; no duplicate
#### Scenario: Stale context
- WHEN project/host missing or ID conflicts with reciprocity/checkout/pane
- THEN read-only inspection; persistent conflict blocks writes/launch

### Requirement: Verify an authorized Driver launch
Supervisor SHALL verify phase grant/worktree/pane delivery, use configured auth only & reconcile pre-retry.
#### Scenario: Worktree dispatch
- WHEN grant/dedicated worktree verified
- THEN relay/launch bound Driver; approved SSH agent only; verify cwd/session/request; exclude host config/auth from tracked wiki
#### Scenario: Unproved delivery
- WHEN launch/delivery/monitoring unproved
- THEN assume no start; no duplicates; retain verified recovery facts

### Requirement: Maintain reactive monitoring
Supervisor SHALL arm launch/unblock one-shot; on wake check bound Driver/repo & rearm while active. Retain custody through verified completion/governance stop.
#### Scenario: Routine progress
- WHEN active or recoverable in-scope failure
- THEN internal diagnosis, progress report & pre-yield rearm
#### Scenario: Monitoring failure
- WHEN active Driver can't attach to timer
- THEN keep session; verified in-session monitor or escalate

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions via numbered Decision Cards for material scope/authority/budget/safety or unresolved evidence conflicts. Only authorized wiki writer writes/reads back brief checkpoint.
#### Scenario: Authority pending
- WHEN Driver needs phase authority
- THEN exact ID/evidence; number choices with recommendation first; keep unused grant; log stage/observed HEAD/next action
#### Scenario: Completion
- WHEN cleanup readback matches authority
- THEN stop timer; log completion/next action in dashboard's source brief
#### Scenario: Interrupted checkpoint
- WHEN interrupted write conflicts with authoritative phase/evidence
- THEN reconcile pre-dispatch; keep unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
Supervisor reference SHALL cover verifier-trust triage & targeted PR-fix delta review within grant.
#### Scenario: Verifier finding
- WHEN assessing finding
- THEN Local-CLI Trust-Boundary Filter: logic/integrity/custody defects vs out-of-model remote trust objections. Keep evidence/disposition authority; regression-test genuine fixes; objections can't clear genuine findings
#### Scenario: Packet spillover
- WHEN scoped PR-fix may need two packets
- THEN ≤2 packets under original scoped grant/cap/review/finish rules; retain exact scope/spend reservation/proof/separate retry authority

### Requirement: Explicit Orca adapter binding
Supervisor SHALL require explicit Orca binding & verify exe/runtime. Env/labels only aid native discovery, incl. case-insensitive Windows `Path` & `PATHEXT`.
#### Scenario: Conflicting hints
- WHEN Orca/Herdr hints coexist without binding
- THEN block sends/implicit selection
#### Scenario: Screen reader collision
- WHEN screen reader resolved as Orca CLI
- THEN refuse; safe read-only inspection only
#### Scenario: Windows resolution
- WHEN native Windows: valid `Path` exe or absolute literal override with spaces
- THEN resolve natively; reject override shell args/metacharacters/controls/missing exe

### Requirement: Bound Driver requests and recovery
Orca SHALL bind exact worktree/runtime/native session/phase/request to grant; reconcile ambiguity/staleness pre-resend/relaunch. Bind original literal request SHA-256 to journal/grant.
#### Scenario: Uncertain submission
- WHEN failed submission or uncertain acceptance
- THEN reconcile possibly active request via native evidence; no duplicate; supported `--retry-request` needs verified original ID/literal bytes
#### Scenario: Stale runtime/handle
- WHEN stale handle record or changed runtime ID
- THEN rediscover; confirm same Driver owns handle pre-send; stop on doubt/conflict
#### Scenario: Input acknowledged
- WHEN Orca 1.4.251 terminal-send confirms original ID
- THEN classify nested send/mutation evidence; keep provider/warnings & distinguish `input_accepted`/`turn_started`; acceptance requires matching native request/phase proof
#### Scenario: Launch/recovery
- WHEN terminal launch authorized or ambiguous
- THEN explicit `--surface terminal`; Driver absent pre-launch; `--retry-launch` needs reconciled original verified op ID & unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
Supervisor SHALL independently qualify monitoring & native human input; neither proved by idle/hook ack alone.
#### Scenario: No monitoring
- WHEN one-shot lacks same-Supervisor return/binding/readback/retire/rearm proof
- THEN block dispatch; allow read-only inspection
#### Scenario: Unproved approval
- WHEN same-session native approval/denial unproved
- THEN block interaction; pane-state/hook insufficient
#### Scenario: Wait capability
- WHEN selecting bounded wait
- THEN `tui-idle` only for supported current TUI agents with verified non-null `agentWait`; else verified exit wait/timeout; neither grants native phase acceptance/governance

### Requirement: Qualify native Windows Orca terminal integration
Windows terminal claims SHALL require private bounded live proof for exact Orca version/platform/client.
#### Scenario: Windows pilot
- WHEN native Orca 1.4.251 pilot authorized
- THEN log disposable discovery/launch, send/retry (`input_accepted` vs `turn_started`), bounded wait/screen read, native same-session approval/denial & wake/readback/rearm attempts, stale-handle owner rediscovery, clean close. Keep active Drivers; proved claims only; other inspection read-only.

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL schema-validate & atomically publish private versioned checkpoints in canonical records root.
#### Scenario: Terminal checkpoint
- WHEN completion checkpoint
- THEN exact change/head, stage, packets/gates, PR observation, next action, UTC update; clear blocker; ship after passing Pages parity & selected local sync
#### Scenario: Invalid checkpoint write
- WHEN schema/confinement/publication fails
- THEN diagnose; keep checkpoint

### Requirement: Read handovers and decisions as observations
Supervisor/Driver SHALL verify shape/freshness/change ID pre-use. Files/wakeups SHALL confer no execution/governance authority.
#### Scenario: Unusable observation
- WHEN handover untrustworthy
- THEN qualified pane fallback; live Git/GitHub reconciliation. Unusable decision: deterministic fallback; preserve Driver checkpoint
#### Scenario: Protected decision
- WHEN approval/execution/finish decision relayed
- THEN verify exact plan commit/digest or finish candidate, separate authority & delivery gates; command-like records are data

### Requirement: Add qualified early wakeups
Supervisor SHALL keep 180–360 s fallback; early wake needs adapter/Driver/phase qualification & pre-action observation/reconciliation.
#### Scenario: Qualified early wake
- WHEN qualified Herdr agent wait, Orca mailbox / Orca TUI idle wake
- THEN check handover/fallback pane; reconcile same Driver pre-rearm/decision; explicit adapter & independent native input checks
#### Scenario: Explicit Herdr reporting
- WHEN valid env flag/pane ID & Herdr confirms pane
- THEN report agent state for plain-terminal Drivers with absent/uncertain native owner, visual metadata for native-owned panes

### Requirement: Consistent release train roles
Guidance SHALL distinguish human Operator, optional external Supervisor, isolated Driver & independent read-only Reviewer. Replay preserves serialized historical identities.
#### Scenario: Parallel changes
- WHEN qualified dispatch of independent Drivers in disjoint worktrees
- THEN per-change authority; reconcile without implementation writes
#### Scenario: Historical evidence
- WHEN replaying legacy role keys
- THEN accept keys; no new authority

### Requirement: Operator wave decision
On request/empty-now resume Supervisor SHALL run `wave-plan --json` & show numbered Decision Card. Targets: 1 recommendation/observations, 2 top brief, 3 inspect/adjust. No dispatch or phase grant from planning/selection.
#### Scenario: Choose recommended wave
- WHEN operator picks 1
- THEN verify live evidence/confirmation/phase grants before dispatch
#### Scenario: No safe wave
- WHEN sequential recommendation
- THEN show fallback/blocker; no unsafe launch
#### Scenario: Excluded overlap
- WHEN A/B qualify; C overlaps A
- THEN option 1 lists A/B and C's blocker
#### Scenario: No target
- WHEN Next empty/blocked
- THEN give reason; inspect only

### Requirement: Bounded revocable Wave-Train grant
Auto-continuation SHALL require explicit valid Wave-Train grant (max_waves, max_wall_hours, kill-switch pause file, auto_promote_loop_improvements); track use/expiry & recheck grant/phase authority pre-launch.
#### Scenario: Continuation denied
- WHEN grant absent/invalid/expired/exhausted, pause file, goal/scope/invariant drift, CI failure or security finding
- THEN recap; bar successor

### Requirement: Exclusive wave claim
Train SHALL reconcile uncertain launch, claim remaining wave durably/exclusively/atomically pre-dispatch; ≤1 successor/claim.
#### Scenario: Final-wave race
- WHEN two continuations vie for last wave
- THEN one durable winner; claimant alone dispatches
#### Scenario: Lost acknowledgement
- WHEN dispatch ack lost
- THEN retain claim & block dispatch pending reconciliation

### Requirement: Fresh Supervisor rotation
After independent adapter qualification/live reconciliation, successor SHALL start fresh with only compact structured verified handover. Support separately proved Herdr/Orca/Antigravity routes.
#### Scenario: Adapter rotation
- WHEN documented authorized route separately proved
- THEN hand over as above
#### Scenario: Adapter unavailable
- WHEN unproved adapter/handover
- THEN log stop; bar launch

### Requirement: Feedback cannot change governance
Supervisor SHALL require human review of governance observations, provisional/advisory hints & Decision Cards at governance gates. Promotions require full charter, independent review & CI/security. Default to recommended safe reversible action within grant absent goal/scope/hard invariant/spend-cap drift. Log action/authority/rationale on one line. Adopted trains run Friction Miner.
#### Scenario: Governance without stop
- WHEN miner finds potential hard-governance improvement without stop
- THEN human-required Later observation; authorized safe waves may proceed without adoption
#### Scenario: Operational hint
- WHEN miner finds operational speedup
- THEN provisional handover hint/Later candidate; gates remain
#### Scenario: Wave retrospective
- WHEN any wave ends, incl. manual
- THEN review all seven: speed/critical path, avoidable roundtrips/rework, token/context/session-rotation efficiency, surprises/footguns, headroom/cap pressure, needless human interruptions & overhaul/reprioritization

### Requirement: Controlled improvement promotion
Train SHALL gate Later operational promotion on auto_promote_loop_improvements, governance, charter, independent review, CI/security.
#### Scenario: Promotion disabled
- WHEN eligible mined operational candidate; flag off
- THEN Later for manual promotion
#### Scenario: Promotion enabled
- WHEN eligible mined operational candidate; flag on
- THEN autopromote only after governance gates pass

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit `wave-train` with optional project/bounded overrides; plain invocation is manual single-decision without train authority.
#### Scenario: Explicit defaults
- WHEN adopting policy plus `wave-train [<project>]` via `/release-train-supervisor` or `$release-train-supervisor`
- THEN default ≤3 waves, six wall hours, operational auto-promotion, `wave-train.pause` in verified private records root; valid overrides allowed; verify bounded revocable grant & separate phase authority pre-dispatch
#### Scenario: Plain resume
- WHEN no `wave-train`
- THEN manual Decision Card; no train grant
#### Scenario: Explicit overrides
- WHEN valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN enforce project bounds; honor explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN invalid values (`auto-promote=flase`), duplicate/conflicting flags or unknown keys
- THEN reject pre-dispatch

### Requirement: Resolve train context before authority
Before grant/pause path, Supervisor SHALL resolve exact project/vault/private records root from verified context & verify repo reciprocity for explicit/automatic selection. Ambiguity requires manual Decision Card and bars launch/promotion.
#### Scenario: One eligible project
- WHEN one non-wiki project in verified vault; none named
- THEN select only on reciprocal repo proof
#### Scenario: Explicit project
- WHEN eligible project named in verified vault with multiple non-wiki projects
- THEN verify reciprocity pre-selection
#### Scenario: Stale association
- WHEN vault's repo reciprocity unconfirmed
- THEN ambiguity stop pre-grant/pause path
#### Scenario: Ambiguous context
- WHEN project/vault/pause root missing/conflicting/ambiguous, incl. multiple eligible unselected projects
- THEN ambiguity stop; infer no train

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL preserve lifecycle bounds/live checks/recap/qualified fresh sessions/valid grants/pause-file conventions/structured startup handover.
#### Scenario: Start/continue train
- WHEN context/authority verified
- THEN `wave-plan --emit-handover`; check pause/live evidence/exclusive claim/separate phase grant pre-dispatch; `wave-recap` at exit; fresh qualified Supervisor pre-successor
#### Scenario: Stop or governance
- WHEN pause file, expired/exhausted bounds, goal/scope/invariant drift, CI/security failure or unresolved evidence
- THEN halt for human governance pre-dispatch; promote eligible operations only with flag/all gates
#### Scenario: Existing grant
- WHEN valid long-form grant uses `pause-<id>`
- THEN honor original bounds/pause path

### Requirement: Preserve atomic wave custody across operating systems
Claims/settlement SHALL use exclusive hard links on Linux/macOS/native Windows; POSIX dir durability on Linux/macOS.
#### Scenario: Windows claim race
- WHEN two Supervisors vie for one successor on supported Windows FS
- THEN one winner; owner alone settles; Windows: no POSIX dir fsync
#### Scenario: POSIX sync failure
- WHEN required Linux/macOS dir sync fails
- THEN report; reconcile via original claim ID

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoints SHALL retry transient EPERM/EBUSY/EACCES with fixed bounds & stay atomic.
#### Scenario: Busy checkpoint
- WHEN another process briefly blocks replacement
- THEN readers see old/complete new checkpoint; report persistent failure without claiming publication

### Requirement: Accept exact Driver planning evidence on native Windows
Native Windows freeze SHALL use guarded OpenSpec proposal & exact Linux/macOS inventory/checks.
#### Scenario: Windows planning paths
- WHEN native status/apply shows exact validated plan files in registered worktree
- THEN freeze plan via retained repo-relative inventory only; reject out-of-scope paths or changed hashes/modes

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL cover disjoint linked worktrees in one clone under one Supervisor & runtime isolation.
#### Scenario: Concurrent runtimes
- WHEN concurrent runtimes or same-revision A/B tests
- THEN per run: separate clone, records/cache roots, scratch vault & custody; coordinate via verified Git/GitHub

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL select Herdr Core/standalone explicitly, verify exe/runtime/attachment pre-launch/interaction & bind existing terminals to exact Driver/worktree. Discovery honors native Windows paths/extensions & supported standalone override; env only assists.
#### Scenario: Authorized launch
- WHEN grant/runtime/attachment/scope/worktree cwd proved; prior launch reconciled
- THEN one terminal; verify binding before prompt; reconcile uncertain creation read-only pre-retry
#### Scenario: Explicit Core on PowerShell
- WHEN Core client/named pipe/scope/terminal match exact Driver/worktree
- THEN qualified session commands; verified checkpoint governs phase acceptance
#### Scenario: Standalone failure
- WHEN standalone unverified incl. Core-only `server_not_running`
- THEN missing attachment and explicit supported recovery; bar auto Core selection/Driver launch/prompt
#### Scenario: Uncertain handover/output
- WHEN ambiguous/mismatched/missing terminal ID/delivery/handover
- THEN keep checkpoint; reconcile read-only; bar duplicate launch/prompt

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL prove exact versions live, preserve literal input/live sessions, bound waits & separate profile diagnostics from structured results.
#### Scenario: Disposable Core pilot
- WHEN pinned Windows/PowerShell/Herdr Core, separately authorized
- THEN privately prove status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation & owned terminal cleanup; keep live Core/unrelated terminals
#### Scenario: Unverified capability
- WHEN exact standalone/Core capability untestable/unproved
- THEN report limits; verified fallback/read-only only; keep qualified Linux/macOS Herdr & Orca

### Requirement: Verify Windows Herdr runtime before agent launch
Harness SHALL verify explicit supported profile/runtime, exe/version & attachment/interaction pre-launch; fail closed without Orca/bare shell/other fallback.
#### Scenario: Invalid profile
- WHEN profile absent/unsupported
- THEN preflight error; no terminal/input
#### Scenario: Unproved regular attachment
- WHEN regular run: unverified Core, `server_not_running` or conflicting standalone/Core attachment hints
- THEN preflight failure; no terminal/input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
Supervisor SHALL expose explicit native Windows Core regular/test profiles; bind regular Drivers/implementers to approved linked worktrees/exact owned terminals; isolate tests.
#### Scenario: Authorized regular run
- WHEN approved linked worktree registered & role/launch/input granted
- THEN verify canonical cwd/worktree; one unique owned background terminal; log Core ID/address/creation time/PID, dir device/file ID; retain approved records/cache/agent state/worktree; Core Codex no-daemon; reverify pre-input/bounded observation/cleanup; long prompts via verified private attempt-bound file outside native argv
#### Scenario: Replaced regular resources
- WHEN registration/runtime/terminal changes pre-input/teardown
- THEN fail closed; keep replacement/unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
Opt-in PowerShell 7+ harness SHALL verify explicit Herdr runtime/attachment & run-owned session/terminal/checkout/records/cache roots/agent profiles pre-launch.
#### Scenario: Attached Core test
- WHEN authorized supported Windows Herdr Core/client test
- THEN verify exact exe/version/named pipe/test-session ID; private session/config, isolated checkout/agent state, unique background terminal; Core Codex no-daemon
#### Scenario: Unproved transport/isolation
- WHEN absent attachment, standalone `server_not_running`, ambiguous transport / exposed personal profile
- THEN fail pre-launch/input; report prerequisite; retain sessions; no implicit adapter swap

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts to verified owned terminals, observe exact native completion & retain private transcript/lifecycle proof by deadline.
#### Scenario: Test observation
- WHEN supported integrated/plain-terminal/detached agent starts in owned terminal
- THEN preserve PowerShell dollars/USD/apostrophes in supported ≤650-char prompts; explicit native/outer deadlines; bind transcript/completion to exact terminal/attempt; known-agent idle insufficient
#### Scenario: Regular input then idle
- WHEN regular Driver/implementer gets dollar/apostrophe prompt or attempt-bound pointer
- THEN preserve approved input; native/outer observation deadlines; match attempt-bound handover/exit proof to terminal readback; idle insufficient; keep applicable private evidence pre-teardown
#### Scenario: PowerShell diagnostics
- WHEN diagnostics accompany structured output
- THEN parse structured output; separate diagnostics

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement & remove only owned terminal resources even after timeout/partial launch. Keep Core live without hc server stop/restart. Preserve approved regular worktree/agent state; release test scratch or explain quarantine.
#### Scenario: Regular failure/timeout
- WHEN regular agent fails/times out after terminal identification
- THEN keep available private transcript/handover/lifecycle proof; reconcile settlement; kill/remove only owned terminal & verify absence
#### Scenario: Core test timeout
- WHEN Core test overruns deadline
- THEN keep available proof; reconcile terminal/children; idempotently kill/remove only owned terminal; verify absence pre-release; report failure; quarantine scratch if settlement unproved
#### Scenario: Uncertain terminal creation
- WHEN launch unverified
- THEN reconcile via runtime inventory pre-retry; bar duplicate/untracked terminals; keep unrelated terminals/live Core

### Requirement: Qualify Windows test-agent capabilities from live evidence
Project SHALL separate offline fixtures from bounded Windows live proof; publish only proved exact Herdr/agent qualifications.
#### Scenario: Native Windows qualification
- WHEN assessing Core delivery matrix
- THEN private exact-version launch/prompt/observation/capture/teardown proof for both profiles, ≥1 integrated & ≥1 plain-terminal/detached agent; qualify proved combinations only, standalone interaction separately; no live agents in default cross-platform offline tests

### Requirement: Transport qualified Driver prompts safely
Supervisor SHALL bind adapter/change/worktree/grant, keep oversized/multiline briefs private & send one safely quoted ≤500-character pointer. Verify settled terminal/linked worktree before reuse.
#### Scenario: Brief metacharacters
- WHEN qualified multiline Orca/Herdr prompt contains dollars/quotes
- THEN recover full private prompt; send bounded literal pointer under same retry identity
#### Scenario: Settled terminal reuse
- WHEN registration/terminal/settlement match authorized linked worktree
- THEN `--terminal` only with verified matching registration
#### Scenario: Orca linked-worktree launch
- WHEN fresh launch / settled reuse in bound linked worktree
- THEN omit worktree-creation `--repo`/`--name`; `--agent` fresh launch, `--terminal` settled reuse
#### Scenario: Reply or send
- WHEN Supervisor replies / sends worker mail
- THEN reply binds original message/run, send binds run/destination/dispatch/subject; qualified commands/literal bodies

### Requirement: Guard Codex Driver startup
Qualified Codex argv launches SHALL default to `check_for_update_on_startup=false` with supported explicit overrides. Windows SHALL reject private config/records attachments. For Orca 1.4.251 report absent argv passthrough; use host config or independently qualified argv launcher.
#### Scenario: Private attachment
- WHEN Codex would attach owner-private root / overlap
- THEN reject pre-spawn/custody mutation
#### Scenario: Startup default
- WHEN qualified Windows/macOS/Linux argv launch
- THEN default `-c check_for_update_on_startup=false` unless supported explicit override
#### Scenario: Orca without argv passthrough
- WHEN Codex Driver launches via qualified Orca 1.4.251
- THEN omit native Codex startup args; report argv limit & qualified alternatives

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use verified descriptors, reject redirected/non-regular records & publish privately/atomically. Preserve records on failure.
#### Scenario: File identity drift
- WHEN path redirects or mismatches verified open record
- THEN reject read/replacement

### Requirement: Retire owned Driver assets in order
Supervisor SHALL stop owned worker, settle terminal & remove only verified owned clean worktree via selected runtime. Reconcile completed steps on retry; retain uncertain/modified assets.
#### Scenario: Orca Windows teardown
- WHEN eligible Orca retry finds completed step
- THEN finish ordered teardown; verify Orca/Git absence
#### Scenario: Herdr Core/Git teardown
- WHEN explicit Herdr Core / verified non-Orca Git-only route
- THEN retire owned terminal via Core as applicable; verify Git worktree removal; privately quarantine eligible scratch; keep dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scans; settle all exact-head PR checks pre-closeout. Authorized squash SHALL use configured author email only if verified against authenticated GitHub account.
#### Scenario: Linked-worktree scanner failure
- WHEN `aikido_scan_paths` exits 2 with established linked-worktree diagnostic
- THEN qualified OpenGrep, same approved checkout/scope; log actual backend/result; surface other failures; keep findings actionable
#### Scenario: Late review or invalid email
- WHEN exact-head `Aikido Security: Deep Review` absent/pending, HEAD drift / Git email unverified
- THEN withhold squash-ready args. Authorized closeout: exact-head checks pass, verified email, separate `--author-email` argument pair.

### Requirement: Surface companion scope drift before freeze
Pre-freeze Supervisor SHALL compare `PROJECT.md` companions & literal repo skill inventories against scope/parallel ownership.
#### Scenario: Omitted companion
- WHEN test/source version pin needs omitted companion
- THEN report path/evidence/disposition pre-freeze; block unresolved scope/ownership conflicts; keep plan/authority

### Requirement: Bound phase brief and terminal prompt
Supervisor SHALL dispatch via private disk-backed brief & bounded trigger.
#### Scenario: Dispatch
- WHEN authority/custody/transport pass
- THEN four blocks: goal, exact scope/companions, constraints/token caps, exact checks. Prefer ≤300 chars; pointer ≤500 & qualified limit.

### Requirement: Bound iterative verification output
Guidance SHALL require targeted iteration checks, all final gates & full evidence with bounded output.
#### Scenario: Noisy check
- WHEN verbose output
- THEN keep output/status; show excerpts/log path; all exact-head gates & independent review required

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL publish discoverable Antigravity/Codex/Claude Code/Grok efficiency guidance: distinguish advisory thresholds from supported controls; retain existing config/grant pins/admission.
#### Scenario: Select controls
- WHEN control depends on version
- THEN verify support; keep pins/admission & qualified fallback
#### Scenario: Package gates
- WHEN verifying package
- THEN verify discovery/links/version pins/≤50 files/Hermes safe parity (zero additions)

### Requirement: Order wave publication
For N ≥ 2 Supervisor SHALL publish in order & reconcile one protected archive post-merge.
#### Scenario: Wave closeout
- WHEN candidates ready
- THEN rebase on verified target; renew exact-head gates/review; publish with `Refs #<issue>`; verify merge pre-advance. Require batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA & per-member acceptance

### Requirement: Serialized repository integration
Refinery SHALL hold one private claim per repo. Normal release needs clean rebase with approved companions, exact-head gates, merge evidence & green main CI. Claimant/authorized operator may abandon active claim with logged reason.
#### Scenario: A candidate tries to advance
- WHEN claim held by another candidate or required evidence missing/invalid
- THEN bar advance/release; retain claim

### Requirement: Measured improvement admission
Heartbeat recommendations SHALL pass existing grant/custody/governance/dispatch checks. Supervisor SHALL bind metric/baseline/target pre-promotion; recommend merge only with comparable measurement & passing regression gates.
#### Scenario: An improvement misses its target
- WHEN comparable evidence misses target or shows regression
- THEN halt promotion; revert/close within authority

### Requirement: Async governance decisions
Supervisor SHALL keep pending Decision Cards private/atomic, require exact active card & allowed code, and bar Wave-Train claims until resolved. Optional Hermes supervision requires live qualification & Direct-CLI review.
#### Scenario: An async reply is absent or invalid
- WHEN notification failure or unknown/expired/replayed/mismatched reply
- THEN no bridge approval; card stays pending
#### Scenario: The operator returns a verified reply
- WHEN exact pending card & bound option verified
- THEN bridge records selection once; existing phase grants govern
