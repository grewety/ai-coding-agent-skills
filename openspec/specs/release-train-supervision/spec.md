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
Supervisor SHALL read vault `hot.md`, `_meta/voice.md`, private `_meta/local.md`, selected project notes and brief. Before governance reconcile exact change/phase/worktree/Driver with live Git/GitHub. Verify wiki/repo reciprocity before following reverse pointers.
#### Scenario: Existing Driver
- WHEN active Driver record matches pane/checkout/phase
- THEN resume; no duplicate
#### Scenario: Stale context
- WHEN missing project/host context or record ID conflicts with reciprocity, live checkout or pane
- THEN inspect read-only; bar writes/launch on persistent conflict

### Requirement: Verify an authorized Driver launch
Supervisor SHALL verify phase grant/worktree, use only configured auth, confirm delivery in selected pane and reconcile uncertainty before retry.
#### Scenario: Worktree dispatch
- WHEN verified phase grant/dedicated worktree
- THEN launch/relay to bound Driver; init SSH agent access only as approved setup requires; verify expected cwd/session/request
- AND exclude host config/auth from tracked wiki
#### Scenario: Unproved delivery
- WHEN host can't confirm correct launch/delivery or capable monitoring
- THEN assume no start; no duplicates
- AND keep verified recovery observations

### Requirement: Maintain reactive monitoring
Supervisor SHALL arm a launch/unblock one-shot, check bound Driver and relevant repo evidence on wake, rearm while active and retain ownership until verified completion or governance stop.
#### Scenario: Routine progress
- WHEN work continues or routine in-scope failure recoverable
- THEN diagnose internally; report progress; rearm pre-yield
#### Scenario: Monitoring failure
- WHEN active Driver can't attach to intended timer
- THEN use available verified in-session monitor
- AND keep session; escalate if no verified monitor remains

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions and use numbered Decision Cards for material scope/authority/budget/safety and unresolved evidence conflicts. One authorized wiki writer SHALL record and read back the selected brief's checkpoint.
#### Scenario: Authority pending
- **WHEN** Driver needs phase authority
- **THEN** show exact ID/evidence; numbered choices, recommendation first
- **AND** keep unused grant; log stage/observed HEAD/next action
#### Scenario: Completion
- **WHEN** delivery authority matches applicable cleanup readback
- **THEN** stop timer; log completion/next action in dashboard source brief
#### Scenario: Interrupted checkpoint
- **WHEN** interrupted write conflicts with authoritative phase/evidence
- **THEN** reconcile brief pre-dispatch; keep unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
Supervisor reference SHALL cover local verifier trust triage and targeted PR-fix delta review within existing authority.
#### Scenario: Verifier finding
- WHEN assessing local verifier finding
- THEN Local-CLI Trust-Boundary Filter separates verifier logic/integrity/custody defects from out-of-model remote trust objections
- AND keep evidence; fix genuine defects with regression tests; use existing disposition authority. Trust objections can't clear genuine findings
#### Scenario: Packet spillover
- WHEN scoped PR-fix review may need two delta packets
- THEN show ≤2-packet request under original scoped grant & cap/review/finish rules
- AND keep exact scope, spend reservation, proof, separate retry authority

### Requirement: Explicit Orca adapter binding
Supervisor SHALL require explicit adapter selection and verify Orca executable/runtime before Driver actions. Env/labels SHALL only aid discovery. Apply native rules incl. case-insensitive Windows `Path` and `PATHEXT`.
#### Scenario: Conflicting hints
- WHEN Orca/Herdr hints coexist; no explicit binding
- THEN block sends/implicit selection
#### Scenario: Screen reader collision
- WHEN system screen reader resolves as Orca CLI
- THEN refuse; only safe read-only inspection
#### Scenario: Windows resolution
- WHEN native Windows Orca from valid `Path` executable or literal absolute override with spaces
- THEN resolve on Windows; override rejects shell args/metacharacters/controls/missing exe

### Requirement: Bound Driver requests and recovery
Orca actions SHALL bind exact worktree/runtime/native session/phase/request to held authority. Reconcile ambiguous/stale observations before resend/relaunch. Journal and authority SHALL bind original literal request SHA-256.
#### Scenario: Uncertain submission
- WHEN submission fails or acceptance uncertain
- THEN original may be active; inspect native evidence; reconcile same request without blind duplication
- AND retry only with supported `--retry-request`, verified original ID/literal bytes
#### Scenario: Stale runtime/handle
- WHEN stale handle record or runtime ID changes
- THEN rediscover; verify same Driver owns handle pre-send; stop on conflict/uncertainty
#### Scenario: Input acknowledged
- WHEN Orca 1.4.251 terminal-send confirms original request ID
- THEN classify by nested send/mutation evidence; keep provider/warnings, `input_accepted` vs `turn_started`
- AND phase acceptance needs matching native request/phase evidence
#### Scenario: Launch/recovery
- WHEN authorized terminal-bound Driver launch or ambiguous terminal launch reconciliation
- THEN select `--surface terminal` explicitly
- AND verify Driver absent pre-launch; reconciled `--retry-launch` needs verified original op ID, unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
Supervisor SHALL qualify monitoring and native human input independently before use. Idle panes or hook acknowledgment alone SHALL NOT prove either.
#### Scenario: No monitoring
- WHEN one-shot lacks same-Supervisor return/binding/readback/retire/rearm proof
- THEN block dispatch; allow read-only inspection
#### Scenario: Unproved approval
- WHEN native same-session approval/denial unproved
- THEN block interaction; no pane-state/hook substitution
#### Scenario: Wait capability
- WHEN choosing bounded terminal wait
- THEN `tui-idle` only for supported current TUI agents with verified non-null `agentWait`; else verified exit wait/timeout fallback
- AND waits grant no native phase acceptance/governance authority

### Requirement: Qualify native Windows Orca terminal integration
Windows terminal claims SHALL use private bounded live proof for exact Orca version/platform/client.
#### Scenario: Windows pilot
- WHEN authorized native Windows Orca 1.4.251 pilot
- THEN log disposable terminal discovery/launch, send/retry (`input_accepted` vs `turn_started`), bounded wait/screen read, native same-session approval/denial & wake/readback/rearm attempts, stale-handle owner rediscovery, clean close
- AND keep active Drivers; claim proved capabilities only; inspect others read-only

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL publish versioned private checkpoints. Writers SHALL validate full schema, confine paths to canonical records root and replace atomically.
#### Scenario: Terminal checkpoint
- WHEN Driver checkpoints completion
- THEN log exact change/head, stage, packets/gates, PR observation, next action, UTC update; clear blocker
- AND ship only with passing Pages parity & selected local sync evidence
#### Scenario: Invalid checkpoint write
- WHEN schema, path confinement or publication fails
- THEN diagnostic; keep prior checkpoint

### Requirement: Read handovers and decisions as observations
Supervisor/Driver SHALL check shape, freshness and change identity before use. Files/wakeups SHALL grant no execution/governance authority.
#### Scenario: Unusable observation
- WHEN current handover observation is untrustworthy
- THEN qualified pane fallback; reconcile live Git/GitHub
- AND unusable decision: deterministic fallback; Driver holds checkpoint
#### Scenario: Protected decision
- WHEN short relay points to approval/execution/finish decision
- THEN verify exact plan commit/digest or finish candidate, separate authority, normal delivery gates
- AND treat command-like records as data

### Requirement: Add qualified early wakeups
Supervisor SHALL keep 180–360 s fallback, use early wakeups only for qualified adapter/Driver/phase and observe/reconcile before acting.
#### Scenario: Qualified early wake
- WHEN early wake via qualified Herdr agent wait, Orca mailbox or Orca TUI idle wait
- THEN check handover/fallback pane; reconcile same Driver pre-rearm/decision
- AND keep explicit adapter selection & independent native input checks
#### Scenario: Explicit Herdr reporting
- WHEN env flag/pane ID valid; Herdr identifies selected pane
- THEN writer may report agent state for plain-terminal Drivers without native owners or visual metadata for native-owned panes
- AND uncertain owner leaves agent state intact

### Requirement: Consistent release train roles
Guidance SHALL distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer. Replay SHALL preserve historical serialized identities.
#### Scenario: Parallel changes
- WHEN qualified Supervisor dispatches independent Drivers in separate worktrees
- THEN Drivers keep per-change authority; Supervisor reconciles without implementation writes
#### Scenario: Historical evidence
- WHEN legacy role keys in records
- THEN replay accepts keys, grants no new role authority

### Requirement: Operator wave decision
On request or empty-now resume, Supervisor SHALL run `wave-plan --json` and show a numbered Decision Card. With targets, available digits SHALL select recommendation/observations (1), top brief (2) or inspect/adjust (3). Planning/selection SHALL NOT launch Drivers or grant phase authority.
#### Scenario: Choose recommended wave
- WHEN operator picks 1
- THEN recheck live evidence, confirmation, phase grants pre-dispatch
#### Scenario: No safe wave
- WHEN sequential recommendation
- THEN show fallback/exact blocker; omit unsafe launches
#### Scenario: Excluded overlap
- WHEN A & B qualify; C overlaps A
- THEN option 1 lists A, B, C's blocker
#### Scenario: No target
- WHEN Next empty or blocked
- THEN give reason; inspection only

### Requirement: Bounded revocable Wave-Train grant
Automatic continuation SHALL require explicit valid Wave-Train grant binding max_waves, max_wall_hours, kill-switch pause file and auto_promote_loop_improvements. Track consumption/expiry; recheck grant and phase authority before each launch.
#### Scenario: Continuation denied
- WHEN absent/invalid/expired/exhausted grant, pause file, or stop for goal/scope/invariant drift, CI failure or security finding
- THEN recap wave; no successor launch

### Requirement: Exclusive wave claim
Train SHALL claim a remaining wave durably, exclusively and atomically before dispatch. Allow at most one successor per claim; reconcile uncertain launches first.
#### Scenario: Final-wave race
- WHEN two continuations race for last wave
- THEN only one wins durable claim; only claimant may dispatch one successor
#### Scenario: Lost acknowledgement
- WHEN adapter loses dispatch-attempt acknowledgment
- THEN hold unresolved claim; block dispatch until actual launch reconciled

### Requirement: Fresh Supervisor rotation
After independent adapter qualification and live reconciliation, each successor SHALL use a fresh Supervisor session with only a compact, structured, verified handover. Support documented Herdr/Orca/Antigravity routes with separate proof.
#### Scenario: Adapter rotation
- **WHEN** authorized successor uses documented Herdr/Orca/Antigravity with separate proof
- **THEN** send verified handover to fresh session; do not reuse prior session
#### Scenario: Adapter unavailable
- **WHEN** unproved adapter or handover
- **THEN** record stop; no launch

### Requirement: Feedback cannot change governance
Supervisor SHALL keep governance observations for human review and hints provisional/advisory. Promotions require full charter, independent review, CI/security. Use recommended safe reversible default only within grant and without goal/scope/hard invariant/spend-cap drift. Log action, authority and rationale on one line. Governance gates SHALL require Decision Cards. Adopted trains run Friction Miner.
#### Scenario: Governance without stop
- WHEN miner finds possible hard-governance improvement without governance stop
- THEN log human-required Later observation; otherwise authorized safe waves may proceed without adoption
#### Scenario: Operational hint
- WHEN miner finds operational speedup
- THEN add provisional handover hint/Later candidate; keep all gates
#### Scenario: Wave retrospective
- WHEN any wave ends, manual included
- THEN Supervisor SHALL review all seven: speed/critical path, avoidable roundtrips/rework, token/context/session-rotation efficiency, surprises/footguns, headroom/cap pressure, needless human interruptions and overhaul/reprioritization

### Requirement: Controlled improvement promotion
Train SHALL gate Later operational promotion on auto_promote_loop_improvements and keep governance, charter, independent review, CI/security gates.
#### Scenario: Promotion disabled
- WHEN eligible operational candidate mined with auto-promotion off
- THEN keep in Later for manual promotion
#### Scenario: Promotion enabled
- WHEN eligible operational candidate mined with auto-promotion on
- THEN autopromote only with all governance gates

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit `wave-train` with optional project and bounded overrides. Plain invocation SHALL stay manual single-decision and SHALL NOT grant a train.
#### Scenario: Explicit defaults
- WHEN invoke `wave-train [<project>]` via `/release-train-supervisor` or `$release-train-supervisor` under adopting policy
- THEN defaults: ≤3 waves, six wall hours, operational auto-promotion, `wave-train.pause` in verified private records root; allow valid overrides
- AND verify bounded revocable grant/separate phase authority pre-dispatch
#### Scenario: Plain resume
- WHEN Supervisor invoked without `wave-train`
- THEN manual resume/Decision Card; no inferred train grant
#### Scenario: Explicit overrides
- WHEN valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply project policy bounds; keep explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN invalid values (e.g. `auto-promote=flase`), conflicting/duplicate flags or unknown keys
- THEN reject pre-dispatch

### Requirement: Resolve train context before authority
Before forming grant/pause path, Supervisor SHALL unambiguously resolve project, vault and private records root from verified context; verify repo reciprocity for explicit/automatic selection. Ambiguity SHALL trigger manual Decision Card without launch/promotion.
#### Scenario: One eligible project
- WHEN verified vault has exactly one non-wiki project & no explicit selection
- THEN Supervisor may select it only after verifying repo reciprocity
#### Scenario: Explicit project
- WHEN operator names eligible project in verified vault with multiple non-wiki projects
- THEN select only with verified repo reciprocity
#### Scenario: Stale association
- WHEN selected project's vault points to repo with unconfirmed reciprocity
- THEN manual Decision Card pre-grant/pause path; no launch/promotion
#### Scenario: Ambiguous context
- WHEN missing/conflicting/ambiguous project/vault/pause root, incl. multiple eligible unselected projects
- THEN manual Decision Card; infer no train or dispatch

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL preserve lifecycle bounds, live safety checks, recap, qualified fresh sessions, valid grants, pause-file conventions and structured startup handover.
#### Scenario: Start/continue train
- WHEN verified context/authority
- THEN get `wave-plan --emit-handover`; before dispatch check pause file/live evidence, verify exclusive claim & separate phase grant
- AND `wave-recap` at exit; rotate to fresh qualified Supervisor pre-successor
#### Scenario: Stop or governance
- WHEN pause file, expired/exhausted bounds, goal/scope/invariant drift, CI/security failure or unresolved evidence
- THEN halt before further dispatch
- AND governance human-required; promote only eligible operations under flag and all delivery gates
#### Scenario: Existing grant
- WHEN valid long-form grant uses `pause-<id>`
- THEN honor original bounds/pause path

### Requirement: Preserve atomic wave custody across operating systems
Claims/settlement SHALL use exclusive hard links on Linux, macOS and native Windows, with POSIX directory durability on Linux/macOS.
#### Scenario: Windows claim race
- WHEN two Supervisors claim one successor on supported Windows FS
- THEN exactly one claim succeeds; only its owner settles
- AND claim/settlement need no POSIX dir fsync on Windows
#### Scenario: POSIX sync failure
- WHEN required Linux/macOS dir sync fails
- THEN report failure; keep original claim ID to reconcile

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoint publication SHALL retry transient EPERM/EBUSY/EACCES within fixed bounds and stay atomic.
#### Scenario: Busy checkpoint
- WHEN other process briefly denies replacement
- THEN readers get old or complete new checkpoint
- AND report persistent failure; claim no publication

### Requirement: Accept exact Driver planning evidence on native Windows
Windows native freeze SHALL use the guarded OpenSpec proposal and the exact Linux/macOS inventory and checks.
#### Scenario: Windows planning paths
- WHEN native status/apply: exact validated plan files in registered Windows worktree
- THEN normal plan-only freeze uses retained repo-relative inventory
- AND bar out-of-scope paths & changed hashes/modes

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL document single-clone linked worktrees for disjoint changes under one Supervisor and runtime isolation.
#### Scenario: Concurrent runtimes
- WHEN concurrent runtimes or same-revision A/B tests
- THEN per run: separate clone, record/cache roots, scratch vault
- AND separate local custody; coordinate via verified Git/GitHub observations

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL explicitly select Herdr Core/standalone and verify executable/runtime/attachment before terminal launch/interaction. Existing terminals SHALL require exact Driver/worktree binding. Windows discovery SHALL honor native paths/extensions and supported standalone override. Env only aids discovery.
#### Scenario: Authorized launch
- **WHEN** verified launch grant/runtime/attachment/scope/worktree cwd; prior launch reconciled
- **THEN** one terminal allowed; verify exact terminal/worktree binding pre-prompt
- **AND** reconcile uncertain creation read-only pre-retry
#### Scenario: Explicit Core on PowerShell
- **WHEN** selected Core client/named pipe/scope/terminal match exact Driver/worktree
- **THEN** use session's qualified Core commands
- **AND** verified Driver checkpoint governs phase acceptance
#### Scenario: Standalone failure
- **WHEN** unverified standalone attachment incl. Core-only `server_not_running`
- **THEN** report missing standalone attachment & supported explicit recovery
- **AND** bar automatic Core selection, Driver launch or prompt
#### Scenario: Uncertain handover/output
- **WHEN** terminal identity/delivery/handover evidence ambiguous, mismatched or unavailable
- **THEN** keep checkpoint; reconcile read-only
- **AND** stop before duplicate launch/prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL prove exact versions live, preserve literal input and live sessions, bound waits and isolate profile diagnostics from structured output.
#### Scenario: Disposable Core pilot
- **WHEN** separately authorized on pinned Windows/PowerShell/Herdr Core
- **THEN** keep private status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation, owned terminal cleanup
- **AND** preserve live Core & unrelated terminals
#### Scenario: Unverified capability
- **WHEN** exact standalone/Core capability untestable or unproved
- **THEN** report observed limits; only verified fallback/read-only inspection
- **AND** keep qualified Linux/macOS Herdr & Orca routes

### Requirement: Verify Windows Herdr runtime before agent launch
Harness SHALL verify explicit supported profile/runtime, executable/version, attachment/interaction before launch. It SHALL fail closed without Orca, bare shell or other fallback.
#### Scenario: Invalid profile
- WHEN profile absent/unsupported
- THEN report preflight profile error; no terminal/input
#### Scenario: Unproved regular attachment
- WHEN regular run: unverified Core, runtime `server_not_running` or standalone/Core hints conflict with attachment
- THEN fail preflight before terminal/input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
The Supervisor SHALL expose explicit regular/test profiles on native Windows Core, bind regular Drivers/implementers to approved linked worktrees and exact owned terminals, and isolate tests.
#### Scenario: Authorized regular run
- **WHEN** regular Driver/implementer has approved registered linked worktree & role/launch/input grants
- **THEN** check canonical cwd/worktree; create one unique owned background terminal; log Core ID/address/creation time/PID, dir device/file ID
- **AND** keep approved records/cache/agent state/worktree; run Core Codex no-daemon; reverify before input, bounded observation or cleanup
- **AND** long prompts via verified attempt-bound private file, outside native argv
#### Scenario: Replaced regular resources
- **WHEN** registered worktree/runtime/terminal changes pre-input/teardown
- **THEN** fail closed; keep replacement/unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
The opt-in PowerShell 7+ harness SHALL require an explicit Herdr runtime, verified attachment and a run-owned session, terminal, checkout, records/cache roots and agent profiles before launch.
#### Scenario: Attached Core test
- **WHEN** authorized test uses supported Windows Herdr Core/client
- **THEN** preflight exact executable/version, named pipe, test-session ID
- **AND** private session/config, isolated checkout/agent state, unique background terminal
- **AND** launch Core Codex no-daemon
#### Scenario: Unproved transport/isolation
- **WHEN** no attachment, standalone `server_not_running`, ambiguous transport or personal profile accessible to agent
- **THEN** report failed prerequisite pre-launch/input
- **AND** keep sessions; no implicit adapter swap

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts to verified owned terminals, observe exact native completion and retain private transcript/lifecycle evidence by deadline.
#### Scenario: Test observation
- WHEN owned terminal starts supported integrated/plain-terminal/detached agent
- THEN preserve PowerShell dollars/USD text/apostrophes in supported ≤650-char prompts
- AND bound native/outer waits by explicit deadlines
- AND bind transcript/completion evidence to exact terminal/attempt
- AND known-agent idle fallback alone can't prove success
#### Scenario: Regular input then idle
- WHEN regular Driver/implementer gets dollar/apostrophe prompt or attempt-bound pointer to longer input
- THEN keep approved input; observe owned terminal by native/outer deadlines
- AND attempt-bound handover/exit proof must match terminal readback; idle alone insufficient
- AND keep applicable private transcript/lifecycle proof pre-teardown
#### Scenario: PowerShell diagnostics
- WHEN diagnostics with structured output
- THEN parse structured output
- AND separate diagnostics

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement and remove only owned terminal resources, even after timeout/partial launch. Both SHALL keep live Core without hc server stop/restart. Regular teardown SHALL retain approved worktree/agent state. Test teardown SHALL release scratch or explain quarantine.
#### Scenario: Regular failure/timeout
- WHEN regular agent fails/times out after identifying owned terminal
- THEN keep available private transcript/handover/lifecycle evidence; reconcile settlement, kill/remove only that terminal, verify absence, keep worktree/approved state
#### Scenario: Core test timeout
- WHEN Core test overruns deadline
- THEN keep available proof; reconcile terminal/children
- AND idempotently kill/remove owned terminal only; verify absence pre-scratch release
- AND report failure; quarantine unresolved scratch if settlement unproved
#### Scenario: Uncertain terminal creation
- WHEN harness can't verify launch outcome
- THEN reconcile original launch via runtime inventory pre-retry; no duplicate/untracked terminal
- AND keep unrelated terminals/live Core

### Requirement: Qualify Windows test-agent capabilities from live evidence
Project SHALL distinguish offline fixtures from bounded Windows live proof; publish only evidence-backed exact Herdr/agent qualifications.
#### Scenario: Native Windows qualification
- WHEN assessing Core delivery matrix
- THEN exact-version private proof of both profiles' launch/prompt/observation/capture/teardown for ≥1 integrated & ≥1 plain-terminal/detached agent
- AND flag unproved combinations unqualified; qualify standalone interaction separately
- AND no live agents in default cross-platform offline tests

### Requirement: Transport qualified Driver prompts safely
Supervisor SHALL bind adapter/change/worktree/grant, keep oversized/multiline briefs private and send one safely quoted ≤500-character pointer. Reuse SHALL require verified settled terminal and linked worktree.
#### Scenario: Brief metacharacters
- WHEN qualified multiline Orca/Herdr prompt contains dollars/quotes
- THEN recover full private change prompt; send one bounded literal pointer with same retry identity
#### Scenario: Settled terminal reuse
- WHEN registration/terminal/prior dispatch settlement match authorized linked worktree
- THEN `--terminal` requires certain matching registration
#### Scenario: Orca linked-worktree launch
- WHEN fresh launch or settled terminal reuse in bound existing linked worktree
- THEN omit worktree-creation `--repo`/`--name`
- AND `--agent` for fresh launch, `--terminal` for settled reuse
#### Scenario: Reply or send
- WHEN Supervisor replies or sends worker mail
- THEN bind replies to original message/run, sends to run/destination/dispatch/subject; use qualified commands/literal bodies

### Requirement: Guard Codex Driver startup
Qualified argv-capable Codex launches SHALL default to `check_for_update_on_startup=false` with supported explicit overrides. Windows launches SHALL reject private config/records attachments. Supervisor SHALL report missing argv passthrough in Orca 1.4.251 and use host config or separately qualified argv launcher.
#### Scenario: Private attachment
- **WHEN** Codex would attach owner-private root or overlapping path
- **THEN** reject pre-spawn/custody mutation
#### Scenario: Startup default
- **WHEN** qualified argv launch on Windows/macOS/Linux
- **THEN** default `-c check_for_update_on_startup=false`
- **AND** keep explicit supported override
#### Scenario: Orca without argv passthrough
- **WHEN** qualified Orca 1.4.251 launches Codex Driver
- **THEN** omit native Codex startup args
- **AND** report argv limit; identify host Codex config or separately qualified argv launcher

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use verified descriptors, reject redirected/non-regular records and preserve private atomic publication and existing records across failure.
#### Scenario: File identity drift
- WHEN path redirects or no longer identifies verified opened record
- THEN reject; no unverified read/replacement

### Requirement: Retire owned Driver assets in order
Supervisor SHALL stop its worker, settle its terminal and remove only verified owned clean worktree via selected runtime. Reconcile completed steps on retry; keep uncertain/modified assets.
#### Scenario: Orca Windows teardown
- WHEN eligible Orca retirement retry finds completed step
- THEN settle worker, close terminal, remove Orca worktree in order; verify Orca/Git absence
#### Scenario: Herdr Core/Git teardown
- WHEN explicit Herdr Core or verified non-Orca Git-only route
- THEN retire owned terminal via Core if applicable; verify Git worktree removal
- AND privately quarantine eligible scratch; keep dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scanning and settle all exact-head PR checks before closeout. Authorized squash SHALL use configured author email only after verification against authenticated GitHub account.
#### Scenario: Linked-worktree scanner failure
- WHEN `aikido_scan_paths` exits 2 with established linked-worktree diagnostic
- THEN qualified OpenGrep for same approved checkout/scope; keep actual backend/result
- AND surface other failures; keep findings actionable
#### Scenario: Late review or invalid email
- WHEN exact-head `Aikido Security: Deep Review` absent/pending, HEAD drift or unverified Git email
- THEN withhold ready squash args
- AND authorized exact-head closeout, checks pass, configured email verified: pass `--author-email` as separate argument pair

### Requirement: Surface companion scope drift before freeze
Before freeze Supervisor SHALL compare `PROJECT.md` companions and literal repo skill inventories with scope and parallel ownership.
#### Scenario: Omitted companion
- WHEN test/source version pin needs out-of-scope companion
- THEN report path/evidence/disposition pre-freeze
- AND block unresolved scope/ownership conflicts; keep plan/authority

### Requirement: Bound phase brief and terminal prompt
Supervisor SHALL dispatch via private disk-backed brief and bounded trigger.
#### Scenario: Dispatch
- WHEN authority/custody/transport pass
- THEN four blocks: goal, exact scope/companions, constraints/token caps, exact checks
- AND prefer ≤300 chars; cap pointer at 500 & qualified limit

### Requirement: Bound iterative verification output
Guidance SHALL require targeted iteration checks, all final-candidate gates and full evidence with bounded output.
#### Scenario: Noisy check
- **WHEN** verbose output
- **THEN** keep output/status; report excerpts/log path
- **AND** require all exact-head gates/independent review

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL publish discoverable Antigravity/Codex/Claude Code/Grok efficiency guidance, distinguish advisory thresholds from supported controls and keep pins/admission in existing config and grants.
#### Scenario: Select controls
- WHEN control depends on version
- THEN verify support; honor config pins/grant admission; keep qualified fallback
#### Scenario: Package gates
- WHEN verifying package
- THEN check discovery/links/version pins/≤50 files/Hermes safe parity with zero additions

### Requirement: Order wave publication
For N ≥ 2, Supervisor SHALL publish in order and reconcile one protected archive after all merges.
#### Scenario: Wave closeout
- WHEN wave candidates ready
- THEN rebase on verified target; renew exact-head gates/review; publish with `Refs #<issue>`; verify merge then advance
- AND require batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA, per-member acceptance

### Requirement: Serialized repository integration
The Refinery SHALL hold one private claim per repository and require a clean rebase with approved companions, exact-head gates, merge evidence and green main CI for normal release. A claimant or authorized operator can abandon an active claim with a recorded reason.
#### Scenario: A candidate tries to advance
- WHEN another candidate holds the claim or required evidence is absent or invalid
- THEN refuse advancement or normal release and retain the outstanding claim.

### Requirement: Measured improvement admission
A heartbeat recommendation SHALL pass existing grant, custody, governance and dispatch checks. The Supervisor SHALL bind an improvement metric, baseline and target before promotion and require a comparable measurement and passing regression gates before recommending merge.

#### Scenario: An improvement misses its target
- **WHEN** comparable evidence shows the candidate falls short or introduces a regression
- **THEN** the Supervisor stops promotion and reverts or closes the candidate under applicable authority.

### Requirement: Async governance decisions

The Supervisor SHALL keep pending Decision Cards in private atomic state, require an exact active card and allowed code, and block Wave-Train claims while a decision is pending. Optional Hermes supervision SHALL require live qualification and preserve Direct-CLI review.

#### Scenario: An async reply is absent or invalid

- **WHEN** notification fails or a reply is unknown, expired, replayed or mismatched
- **THEN** the bridge grants no approval and keeps any pending card unresolved

#### Scenario: The operator returns a verified reply

- **WHEN** the exact pending card and bound option are verified
- **THEN** the bridge records the selection once and existing phase grants still govern action
