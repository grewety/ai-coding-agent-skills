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
- WHEN recorded active Driver matches pane, checkout and phase
- THEN resume; do not duplicate
#### Scenario: Stale context
- WHEN project/host context is missing or recorded identity conflicts with reciprocity, live checkout or pane
- THEN gather read-only evidence; stop before writes/launch if conflict persists

### Requirement: Verify an authorized Driver launch
Supervisor SHALL verify phase grant/worktree, use only configured auth, confirm delivery in selected pane and reconcile uncertainty before retry.
#### Scenario: Worktree dispatch
- WHEN phase grant and dedicated worktree are verified
- THEN launch/relay into bound Driver, initialize SSH agent access only as approved setup requires, and observe expected cwd/session/request
- AND keep host config/auth out of tracked wiki files
#### Scenario: Unproved delivery
- WHEN host cannot confirm correct launch, delivery or capable monitoring
- THEN assume no start; send no duplicate
- AND retain verified recovery observations

### Requirement: Maintain reactive monitoring
Supervisor SHALL arm a one-shot at launch/unblock. On wake check bound Driver and relevant repo evidence; rearm while active and retain ownership until verified completion or governance stop.
#### Scenario: Routine progress
- WHEN check finds work or routine in-scope recoverable failure
- THEN diagnose internally, report observed progress and rearm before yielding
#### Scenario: Monitoring failure
- WHEN active Driver cannot attach to intended timer
- THEN use verified in-session monitoring if available
- AND preserve active session; escalate if no verified monitor remains

### Requirement: Record a real stop
Supervisor SHALL relay exact decisions and use numbered Decision Cards for material scope/authority/budget/safety and unresolved evidence conflicts. One authorized wiki writer SHALL record and read back selected brief's checkpoint.
#### Scenario: Authority pending
- WHEN Driver reaches a phase needing operator authority
- THEN show exact identity/evidence with numbered choices, recommendation first
- AND retain unused grant; record stage, observed HEAD and next action
#### Scenario: Completion
- WHEN delivery authority agrees with applicable cleanup readback
- THEN stop timer; record completion/next safe action in dashboard source brief
#### Scenario: Interrupted checkpoint
- WHEN interrupted write leaves brief checkpoint inconsistent with authoritative phase/evidence
- THEN reconcile selected brief before dispatch; preserve unrelated briefs/dashboards

### Requirement: Supervisor guidance for verifier findings and PR fixes
Supervisor reference SHALL cover local verifier trust triage and targeted PR-fix delta review within existing authority.
#### Scenario: Verifier finding
- WHEN finding concerns local CLI verifier
- THEN use Local-CLI Trust-Boundary Filter to distinguish verifier logic/integrity/custody defects from out-of-model remote trust objections
- AND retain evidence, fix genuine defects with regression tests and use existing disposition authority. Trust-model objections cannot clear genuine findings
#### Scenario: Packet spillover
- WHEN targeted PR-fix delta review may need two packets
- THEN document requesting ≤2 packets within original scoped grant under cap, review and finish rules
- AND retain exact scope, spend reservation, proof and separate retry authority

### Requirement: Explicit Orca adapter binding
Supervisor SHALL require explicit adapter selection and verify Orca executable/runtime before Driver actions. Env/labels SHALL only aid discovery. Apply native rules incl. case-insensitive Windows `Path` and `PATHEXT`.
#### Scenario: Conflicting hints
- WHEN Orca and Herdr hints coexist without selected explicit binding
- THEN block sends and implicit selection
#### Scenario: Screen reader collision
- WHEN executable resolution finds system screen reader as candidate Orca CLI
- THEN refuse candidate and offer only safe read-only evidence inspection
#### Scenario: Windows resolution
- WHEN valid `Path` executable or literal absolute override with spaces selects native Windows Orca
- THEN apply Windows resolution; reject shell args, metacharacters, controls or missing executables in overrides

### Requirement: Bound Driver requests and recovery
Orca actions SHALL bind exact worktree/runtime/native session/phase/request to held authority. Reconcile ambiguous/stale observations before resend/relaunch. Journal and authority SHALL bind original literal request SHA-256.
#### Scenario: Uncertain submission
- WHEN submission fails or acceptance is uncertain
- THEN treat original as possibly active; inspect native evidence and reconcile same request without blind duplication
- AND retry sends only via supported `--retry-request`, verified original ID and literal bytes
#### Scenario: Stale runtime/handle
- WHEN recorded handle is stale or runtime identity changes
- THEN rediscover handle and verify unchanged Driver ownership before sending; stop on conflict or uncertainty
#### Scenario: Input acknowledged
- WHEN Orca 1.4.251 terminal-send acknowledges matching original request identity
- THEN classify from nested send/mutation evidence; retain provider, warnings and `input_accepted` vs `turn_started`
- AND claim phase acceptance only with matching native request and phase evidence
#### Scenario: Launch/recovery
- WHEN admitted to launch terminal-bound Driver or reconcile ambiguous terminal launch
- THEN explicitly select `--surface terminal`
- AND verify Driver absence before fresh launch; after reconciliation use `--retry-launch` with verified original operation ID and unchanged agent/request

### Requirement: Qualified Orca monitoring and human input
Supervisor SHALL independently qualify monitoring and native human input before use. Idle panes or hook acknowledgment alone SHALL NOT prove either.
#### Scenario: No monitoring
- WHEN one-shot cannot return to same Supervisor with binding, readback and retire/rearm evidence
- THEN block dispatch; allow read-only inspection
#### Scenario: Unproved approval
- WHEN same-session native approval/denial cannot be proved
- THEN block interaction; never substitute pane state or hook result
#### Scenario: Wait capability
- WHEN Supervisor chooses bounded terminal wait
- THEN use `tui-idle` only for supported current TUI agents with verified non-null `agentWait`; else verified exit wait/timeout fallback
- AND waits grant no native phase acceptance or governance authority

### Requirement: Qualify native Windows Orca terminal integration
Supervisor SHALL retain private bounded live qualification for exact Orca version/platform/client before claiming Windows terminal capabilities.
#### Scenario: Windows pilot
- WHEN authorized native Windows pilot uses Orca 1.4.251
- THEN record disposable terminal discovery/launch, send/retry (`input_accepted` vs `turn_started`), bounded wait/screen read, same-session native approval/denial and monitor wake/readback/rearm attempts, stale-handle ownership rediscovery and clean close
- AND preserve active Drivers; claim only proved capabilities and inspect unproved ones read-only

### Requirement: Publish an atomic Driver checkpoint
Drivers SHALL publish versioned private change checkpoints. Writers SHALL validate full schema, confine paths to canonical records root and replace atomically.
#### Scenario: Terminal checkpoint
- WHEN Driver writes completed checkpoint
- THEN retain exact change/head, stage, packets/gates, PR observation, next action and UTC update; clear blocker
- AND shipment requires passing Pages parity and selected local sync evidence
#### Scenario: Invalid checkpoint write
- WHEN schema validation, path confinement or publication fails
- THEN report diagnostic; preserve previously published checkpoint

### Requirement: Read handovers and decisions as observations
Supervisor/Driver SHALL check shape, freshness and change identity before use. Files/wakeups SHALL grant no execution/governance authority.
#### Scenario: Unusable observation
- WHEN handover cannot be trusted as current observation
- THEN use qualified pane fallback and reconcile live Git/GitHub
- AND unusable decisions yield deterministic fallback; Driver stays at current checkpoint
#### Scenario: Protected decision
- WHEN short relay points to decision for approval, execution or finish
- THEN verify exact plan commit/digest or finish candidate, separate authority and normal delivery gates
- AND treat command-like record text as data

### Requirement: Add qualified early wakeups
Supervisor SHALL keep 180–360 s fallback, use early wakeups only for qualified adapter/Driver/phase and observe/reconcile before acting.
#### Scenario: Qualified early wake
- WHEN qualified Herdr agent wait, Orca mailbox or Orca TUI idle wait wakes Supervisor early
- THEN inspect handover/fallback pane and reconcile same Driver before rearm or decision
- AND preserve explicit adapter selection and independent native input checks
#### Scenario: Explicit Herdr reporting
- WHEN env flag/pane ID validate and Herdr can identify selected pane
- THEN writer may report agent state for plain-terminal Drivers without native owners, or visual metadata for native-owned panes
- AND uncertain ownership leaves agent state untouched

### Requirement: Consistent release train roles
Guidance SHALL distinguish human Operator, optional external Supervisor, isolated Driver and independent read-only Reviewer. Keep historical serialized identities.
#### Scenario: Parallel changes
- WHEN qualified Supervisor dispatches independent Drivers to separate worktrees
- THEN Drivers keep per-change authority; Supervisor reconciles without implementation writes
#### Scenario: Historical evidence
- WHEN records use legacy serialized role keys
- THEN replay accepts keys without new role authority.

### Requirement: Operator wave decision
On request or empty-now resume, Supervisor SHALL run `wave-plan --json` and show numbered Decision Card. With targets offer 1 recommendation/observations, 2 top brief, 3 inspect/adjust. Digits SHALL select available choices. Planning/selection SHALL NOT launch Drivers or grant phase authority.
#### Scenario: Choose recommended wave
- WHEN operator chooses 1
- THEN recheck live evidence, confirmation and phase grants before dispatch.
#### Scenario: No safe wave
- WHEN sequential work is recommended
- THEN show fallback and exact blocker; omit unsafe launches.
#### Scenario: Excluded overlap
- WHEN A and B qualify and C overlaps A
- THEN option 1 lists A, B and C's blocker.
#### Scenario: No target
- WHEN Next is empty or blocked
- THEN explain why; offer inspection only.

### Requirement: Bounded revocable Wave-Train grant
Automatic continuation SHALL require explicit valid Wave-Train grant binding max_waves, max_wall_hours, kill-switch pause file and auto_promote_loop_improvements. Track consumption/expiry; recheck grant and phase authority before each launch.
#### Scenario: Continuation denied
- WHEN grant is absent/invalid/expired/exhausted, pause file exists or goal/scope/invariant drift, CI failure or security finding triggers stop
- THEN recap wave and stop without successor launch

### Requirement: Exclusive wave claim
Train SHALL claim a remaining wave durably, exclusively and atomically before dispatch. Allow at most one successor per claim; reconcile uncertain launches first.
#### Scenario: Final-wave race
- WHEN two continuations race for final wave
- THEN only one wins durable claim; only claimant may dispatch one successor
#### Scenario: Lost acknowledgement
- WHEN adapter acknowledgment is lost after dispatch attempt
- THEN keep claim unresolved and block dispatch until actual launch is reconciled

### Requirement: Fresh Supervisor rotation
With independent adapter qualification and live reconciliation, each successor SHALL use fresh Supervisor session with only compact structured verified handover. Support documented Herdr/Orca/Antigravity routes with separate proof.
#### Scenario: Adapter rotation
- WHEN launching authorized successor via Herdr, Orca or Antigravity
- THEN send verified handover to fresh session; do not reuse prior session
#### Scenario: Adapter unavailable
- WHEN adapter qualification or handover verification is missing
- THEN record stop; no successor launch

### Requirement: Feedback cannot change governance
Supervisor SHALL retain governance observations for human review and keep hints provisional/advisory. Promotions require full charter, independent review, CI/security. Use recommended safe reversible default only within grant and without goal/scope/hard invariant/spend-cap drift. Log action, authority and rationale on one line. Governance gates SHALL require Decision Cards. Adopted trains run Friction Miner.
#### Scenario: Governance without stop
- WHEN miner finds possible hard-governance improvement without governance stop
- THEN record human-required Later observation; otherwise authorized safe waves may proceed without applying it
#### Scenario: Operational hint
- WHEN miner identifies operational speedup
- THEN include provisional handover hint and Later candidate; retain every gate
#### Scenario: Wave retrospective
- WHEN any wave ends, including manual wave
- THEN Supervisor SHALL review all seven: speed/critical path, preventable roundtrips/rework, token/context/session-rotation efficiency, surprises/footguns, headroom/cap pressure, needless human interruptions and plan overhaul/reprioritization

### Requirement: Controlled improvement promotion
Train SHALL gate eligible Later operational promotion on auto_promote_loop_improvements and keep governance, charter, independent review, CI/security gates.
#### Scenario: Promotion disabled
- WHEN auto_promote_loop_improvements is false and eligible operational candidate is mined
- THEN keep it in Later for manual promotion
#### Scenario: Promotion enabled
- WHEN auto_promote_loop_improvements is true and eligible operational candidate is mined
- THEN autopromote only with all governance gates

### Requirement: Explicit short Wave-Train invocation
Supervisor SHALL accept explicit `wave-train` with optional project and bounded overrides. Plain invocation SHALL stay manual single-decision and SHALL NOT grant a train.
#### Scenario: Explicit defaults
- WHEN an operator invokes `/release-train-supervisor wave-train [<project>]` or `$release-train-supervisor wave-train [<project>]` under adopting policy
- THEN default to ≤3 waves, six wall hours, operational auto-promotion and `wave-train.pause` in verified private records root; honor valid overrides
- AND verify bounded revocable grant and separate phase authority before dispatch
#### Scenario: Plain resume
- WHEN operator invokes Supervisor without `wave-train`
- THEN resume manual supervision or show manual Decision Card; infer no train grant
#### Scenario: Explicit overrides
- WHEN given valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- THEN apply bounds within project policy; retain explicit long-form overrides
#### Scenario: Rejected overrides
- WHEN invocation has invalid values (e.g. `auto-promote=flase`), conflicting/duplicate flags or unknown keys
- THEN reject before dispatch

### Requirement: Resolve train context before authority
Before forming grant/pause path, Supervisor SHALL unambiguously resolve project, vault and private records root from verified context; verify repo reciprocity for explicit/automatic selection. Ambiguity SHALL trigger manual Decision Card without launch/promotion.
#### Scenario: One eligible project
- WHEN verified vault has exactly one non-wiki project and no explicit selection
- THEN Supervisor may select it only after verifying repo reciprocity
#### Scenario: Explicit project
- WHEN operator names eligible project in verified vault with multiple non-wiki projects
- THEN select only after verifying repo reciprocity
#### Scenario: Stale association
- WHEN selected project's vault entry points to repo with unconfirmed reciprocity
- THEN show manual Decision Card before forming grant/pause path; no launch/promotion
#### Scenario: Ambiguous context
- WHEN project/vault/pause root is missing, conflicting or ambiguous, including multiple eligible unselected projects
- THEN show manual Decision Card; infer no train or dispatch

### Requirement: Preserve bounded train safety at short entry
Short entry SHALL retain bounded lifecycle, structured startup handover, live safety checks, recap, qualified fresh sessions, valid grants and pause-file conventions.
#### Scenario: Start/continue train
- WHEN context and authority are verified
- THEN obtain `wave-plan --emit-handover`, check pause file/live evidence and verify exclusive claim and separate phase grant before dispatch
- AND run `wave-recap` at wave exit; rotate to qualified fresh Supervisor before successor
#### Scenario: Stop or governance
- WHEN pause file exists, bounds expire/exhaust, goal/scope/invariants drift, CI/security fails or evidence is unresolved
- THEN halt train before further dispatch
- AND keep governance human-required; promote only eligible operations under flag and all delivery gates
#### Scenario: Existing grant
- WHEN existing valid long-form grant uses `pause-<id>`
- THEN honor original bounds and pause path

### Requirement: Preserve atomic wave custody across operating systems
Claims/settlement SHALL use exclusive hard-link publication on Linux, macOS and native Windows with POSIX directory durability on Linux/macOS.
#### Scenario: Windows claim race
- WHEN two Supervisors claim one successor on supported Windows filesystem
- THEN exactly one claim succeeds; only its owner can settle
- AND claim/settlement need no POSIX directory fsync on Windows
#### Scenario: POSIX sync failure
- WHEN required directory sync fails on Linux/macOS
- THEN report failure and retain original claim identity for reconciliation

### Requirement: Tolerate transient Windows checkpoint replacement failures
Windows checkpoint publication SHALL retry transient EPERM/EBUSY/EACCES within fixed bounds and stay atomic.
#### Scenario: Busy checkpoint
- WHEN another process briefly denies checkpoint replacement
- THEN readers see old or complete new checkpoint
- AND report persistent failure; claim no publication

### Requirement: Accept exact Driver planning evidence on native Windows
Native Windows freeze SHALL follow guarded OpenSpec proposal with same exact inventory/checks as Linux/macOS.
#### Scenario: Windows planning paths
- WHEN native status/apply identifies exact validated plan files in registered Windows worktree
- THEN use retained repo-relative inventory and allow normal plan-only freeze
- AND block out-of-scope paths and changed hashes/modes

### Requirement: Document concurrent runtime checkout isolation
Guidance SHALL cover linked worktrees in one clone for disjoint changes under one Supervisor; concurrent runtimes/same-revision A/B tests need separate clones, records/cache roots and scratch vaults.
#### Scenario: Concurrent runtimes
- WHEN operators run concurrent runtimes on same revision
- THEN assign each separate clone, records/cache roots and scratch vault
- AND keep local custody distinct and coordinate through verified Git/GitHub observations

### Requirement: Explicit native Windows Herdr binding
Supervisor SHALL explicitly select Herdr Core/standalone and verify executable/runtime/attachment before terminal launch/interaction. Existing terminals SHALL require exact Driver/worktree binding. Windows discovery SHALL honor native paths/extensions and supported standalone override. Env only aids discovery.
#### Scenario: Authorized launch
- WHEN launch grant, runtime, attachment/scope and worktree cwd are verified and prior launch reconciled
- THEN permit one terminal creation; verify exact terminal/worktree binding before prompt
- AND reconcile uncertain creation read-only before retry
#### Scenario: Explicit Core on PowerShell
- WHEN selected Core client, named pipe, scope and terminal exactly match verified Driver/worktree
- THEN use session's qualified Core commands
- AND leave phase acceptance to verified Driver checkpoint
#### Scenario: Standalone failure
- WHEN standalone lacks verified attachment, including `server_not_running` in Core-only session
- THEN report missing standalone attachment and supported explicit recovery
- AND forbid automatic Core selection, Driver launch or prompt
#### Scenario: Uncertain handover/output
- WHEN terminal identity, delivery or handover evidence is ambiguous, mismatched or unavailable
- THEN preserve checkpoint and reconcile read-only
- AND stop before duplicate launch or prompt delivery

### Requirement: Qualify Windows PowerShell Herdr supervision
Windows PowerShell Herdr SHALL require exact-version native live proof. Preserve literal input/live sessions, bound waits and isolate profile diagnostics from structured output.
#### Scenario: Disposable Core pilot
- WHEN separately authorized on pinned Windows, PowerShell and Herdr Core
- THEN privately retain status/discovery, disposable launch/exact cwd, literal dollar/USD receipt, bounded wait/readback, authoritative handover reconciliation and owned terminal cleanup
- AND preserve live Core and unrelated terminals
#### Scenario: Unverified capability
- WHEN exact standalone/Core capability is untestable or unproved
- THEN report observed limits; offer only verified fallback or read-only inspection
- AND retain qualified Linux/macOS Herdr and Orca routes

### Requirement: Verify Windows Herdr runtime before agent launch
Harness SHALL verify explicit supported profile/runtime, executable/version, attachment/interaction before launch. It SHALL fail closed without Orca, bare shell or other fallback.
#### Scenario: Invalid profile
- WHEN profile is absent or unsupported
- THEN report preflight profile error without terminal creation/input
#### Scenario: Unproved regular attachment
- WHEN regular run lacks verified Core, runtime reports server_not_running, or standalone/Core hints conflict with attachment
- THEN fail preflight without terminal creation/input

### Requirement: Bind regular Windows Herdr agent runs to approved worktrees
Supervisor SHALL expose explicit regular/test profiles on shared native Windows Core. Bind regular Drivers/implementers to approved linked worktrees and exact owned terminals; isolate tests.
#### Scenario: Authorized regular run
- WHEN regular profile has approved registered linked worktree and role/launch/input grants
- THEN verify canonical cwd/worktree, create one unique background terminal and retain Core ID, address, creation timestamp, PID and directory device/file ID
- AND keep approved records/cache/agent state/worktree, use Core Codex no-daemon and reverify before prompt, bounded observation or cleanup
- AND send longer instructions by verified attempt-bound private file, outside native argv
#### Scenario: Replaced regular resources
- WHEN registered worktree, runtime or terminal differs before input/teardown
- THEN fail closed; preserve replacement and unrelated terminals

### Requirement: Isolate native Windows Herdr test-agent runs
Ship opt-in PowerShell 7+ harness with explicit Herdr runtime and verified attachment. Before launch each run SHALL own its session, background terminal, scratch checkout, records/cache roots and agent profiles.
#### Scenario: Attached Core test
- WHEN authorized test selects supported native Windows Herdr Core/client combination
- THEN preflight verifies exact executable/version, named pipe and test-session identity
- AND use private session/config, isolated checkout/agent state and one unique background terminal
- AND launch Core Codex in no-daemon mode
#### Scenario: Unproved transport/isolation
- WHEN attachment is missing, standalone reports `server_not_running`, transport is ambiguous or agent could access personal profile
- THEN report failed prerequisite before launch/prompt
- AND retain existing sessions; forbid implicit adapter substitution

### Requirement: Observe bounded Windows Herdr runs in both profiles
Both profiles SHALL send bounded literal prompts to verified owned terminals, observe exact native completion and retain private transcript/lifecycle evidence by deadline.
#### Scenario: Test observation
- WHEN owned terminal starts supported integrated, plain-terminal or detached agent
- THEN preserve PowerShell dollars, USD text and apostrophes in supported ≤650-character prompts
- AND bound native/outer waits by explicit deadlines
- AND bind transcript and completion evidence to exact terminal/attempt
- AND known-agent idle fallback alone proves no success
#### Scenario: Regular input then idle
- WHEN regular Driver/implementer receives prompt containing dollars/apostrophes or attempt-bound pointer for longer input
- THEN preserve approved input and observe owned terminal by native/outer deadlines
- AND require attempt-bound handover/exit evidence tied to terminal readback; idle alone is insufficient
- AND retain applicable private transcript/lifecycle evidence before teardown
#### Scenario: PowerShell diagnostics
- WHEN diagnostics accompany structured transport response
- THEN parse structured output channel
- AND keep diagnostic evidence separate

### Requirement: Reconcile and tear down owned Windows Herdr execution assets
Both profiles SHALL verify settlement and remove only owned terminal resources, even after timeout/partial launch. Both SHALL keep live Core without hc server stop/restart. Regular teardown SHALL retain approved worktree/agent state. Test teardown SHALL release scratch or explain quarantine.
#### Scenario: Regular failure/timeout
- WHEN regular agent fails or times out after owned terminal identification
- THEN retain available private transcript/handover/lifecycle evidence, reconcile settlement, kill/remove only that terminal, verify absence and preserve worktree/approved state
#### Scenario: Core test timeout
- WHEN Core test exceeds deadline
- THEN retain available evidence; reconcile terminal and children
- AND idempotently kill/remove only owned terminal; verify absence before scratch release
- AND report failure; quarantine unresolved scratch if settlement is unproved
#### Scenario: Uncertain terminal creation
- WHEN harness cannot verify whether launch took effect
- THEN reconcile original attempt with runtime inventory before retry; create no duplicate/untracked terminal
- AND preserve unrelated terminals and live Core

### Requirement: Qualify Windows test-agent capabilities from live evidence
Project SHALL distinguish offline fixtures from bounded Windows live proof; publish only evidence-backed exact Herdr/agent qualifications.
#### Scenario: Native Windows qualification
- WHEN Core matrix is assessed for delivery
- THEN private evidence proves launch/prompt/observation/capture/teardown in both profiles for ≥1 integrated and ≥1 plain-terminal/detached agent at exact versions
- AND mark unproved combinations unqualified; qualify standalone interaction separately
- AND default cross-platform offline tests launch no live agents

### Requirement: Transport qualified Driver prompts safely
Supervisor SHALL bind adapter/change/worktree/grant, keep oversized/multiline briefs private and send one safely quoted ≤500-character pointer. Reuse SHALL require verified settled terminal and linked worktree.
#### Scenario: Brief metacharacters
- WHEN qualified Orca/Herdr multiline prompt contains dollars or quotes
- THEN recover full private change prompt and send one bounded literal pointer with unchanged retry identity
#### Scenario: Settled terminal reuse
- WHEN registration, terminal and prior dispatch settlement agree with authorized linked worktree
- THEN use `--terminal` only with certain matching registration
#### Scenario: Orca linked-worktree launch
- WHEN Supervisor launches fresh terminal or reuses settled terminal in bound existing linked worktree
- THEN omit worktree creation args `--repo` and `--name`
- AND use `--agent` for fresh launch and `--terminal` for settled reuse
#### Scenario: Reply or send
- WHEN Supervisor replies to worker mail or sends separate message
- THEN bind replies to original message/run and sends to run/destination/dispatch/subject; use qualified commands and literal bodies

### Requirement: Guard Codex Driver startup
Qualified argv-capable Codex launches SHALL default to `check_for_update_on_startup=false` with supported explicit overrides. Windows launches SHALL reject private config/records attachments. Supervisor SHALL report missing argv passthrough in Orca 1.4.251 and use host config or separately qualified argv launcher.
#### Scenario: Private attachment
- WHEN Codex would attach owner-private root or overlapping path
- THEN reject before spawn or custody mutation
#### Scenario: Startup default
- WHEN Driver launches Codex via qualified argv-capable adapter on Windows/macOS/Linux
- THEN launch defaults to `-c check_for_update_on_startup=false`
- AND retain explicit supported override
#### Scenario: Orca without argv passthrough
- WHEN Driver launches Codex via qualified Orca 1.4.251
- THEN omit native Codex startup args
- AND report limit; identify host Codex config or qualified argv launcher

### Requirement: Preserve private Supervisor file custody
Supervisor I/O SHALL use verified descriptors, reject redirected/non-regular records and preserve private atomic publication and existing records across failure.
#### Scenario: File identity drift
- WHEN record path redirects or no longer identifies verified opened file
- THEN reject without unverified reads or replacement

### Requirement: Retire owned Driver assets in order
Supervisor SHALL stop its worker, settle its terminal and remove only verified owned clean worktree via selected runtime. Reconcile completed steps on retry; keep uncertain/modified assets.
#### Scenario: Orca Windows teardown
- WHEN retry finds completed step while retiring eligible Orca assets
- THEN settle worker, close terminal, remove Orca worktree in order; verify absence in Orca and Git
#### Scenario: Herdr Core/Git teardown
- WHEN explicit host is Herdr Core or verified non-Orca Git-only route
- THEN retire owned terminal via Core if applicable; verify Git worktree removal
- AND quarantine eligible scratch privately; retain dirty/unproved assets

### Requirement: Bind closeout checks and author identity
Support linked-worktree scanning and settle all exact-head PR checks before closeout. Authorized squash SHALL use configured author email only after verification against authenticated GitHub account.
#### Scenario: Linked-worktree scanner failure
- WHEN `aikido_scan_paths` exits 2 with established linked-worktree diagnostic
- THEN use qualified OpenGrep on same approved checkout/scope; retain actual backend/result
- AND keep other failures explicit and findings actionable
#### Scenario: Late review or invalid email
- WHEN exact-head `Aikido Security: Deep Review` is absent/pending, HEAD drifts or Git email is unverified
- THEN withhold ready squash arguments
- AND on authorized exact-head closeout with passing checks and verified configured email, pass `--author-email` as separate argument pair

### Requirement: Surface companion scope drift before freeze
Before freeze Supervisor SHALL compare `PROJECT.md` companions and literal repo skill inventories with scope and parallel ownership.
#### Scenario: Omitted companion
- WHEN test/source version pin needs out-of-scope companion
- THEN report path, evidence and disposition before freeze
- AND block unresolved scope/ownership conflicts; preserve plan and authority

### Requirement: Bound phase brief and terminal prompt
Supervisor SHALL dispatch via private disk-backed brief and bounded trigger.
#### Scenario: Dispatch
- WHEN authority, custody and transport pass
- THEN use four blocks for goal, exact scope/companions, constraints/token caps and exact checks
- AND use pointer ≤300 characters if possible; cap at 500 and qualified limit

### Requirement: Bound iterative verification output
Guidance SHALL require targeted iteration checks and complete final-candidate gates. Retain full evidence with bounded output.
#### Scenario: Noisy check
- WHEN output is verbose
- THEN retain output/status; report excerpts and log path
- AND require all exact-head gates and independent review

### Requirement: Publish qualified CLI efficiency guidance
Supervisor SHALL publish discoverable Antigravity/Codex/Claude Code/Grok efficiency guidance, distinguish advisory thresholds from supported controls and keep pins/admission in existing config and grants.
#### Scenario: Select controls
- WHEN control is version-sensitive
- THEN verify support, honor pins/grants and retain qualified fallback
#### Scenario: Package gates
- WHEN verifying package
- THEN check discovery, links, version pins, ≤50 files and Hermes safe parity with zero additions

### Requirement: Order wave publication
For N ≥ 2, Supervisor SHALL publish in order and reconcile one protected archive after all merges.
#### Scenario: Wave closeout
- WHEN wave candidates are ready
- THEN rebase onto verified target, renew exact-head gates/review, publish with `Refs #<issue>` and verify merge before advancing.
- AND require batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA and per-member acceptance
