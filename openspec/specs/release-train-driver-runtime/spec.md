---
metadata_version: 1
artifact: spec
capability: release-train-driver-runtime
---
# release-train-driver-runtime Specification

## Purpose

Control how Supervisors launch, observe, recover and retire Driver sessions while protecting terminal access and checkpoint evidence.

## Requirements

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
- **WHEN** the Supervisor considers a control specific to a CLI version
- **THEN** verify that the installed version supports the control, that it respects the pinned host configuration and active phase grant, and that admission checks pass for the intended invocation.
- **AND** if the control is unsupported, retain the qualified client settings as the fallback. Verify the same host pins, grant and admission before using that fallback. Stop if verification fails.
#### Scenario: Package gates
- WHEN packaging
- THEN check discovery/links/version pins/≤150 files/Hermes safe parity (zero additions)
#### Scenario: mcode
- WHEN operator requests read-only advice
- THEN standalone mcode exec --permission smart (lightweight or isolated profile with empty mcp.json), Windows stdin via mcode.cmd/node cli.js. Never --permission off, host.json, run-readonly-review.mjs or mcode exec review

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

### Requirement: Publish independent Core decisions and private briefs
The Supervisor SHALL preserve separate record layouts and validate one independently authorized decision per change against the installed descriptor, operator readback and current Driver checkpoint. Terminal bindings SHALL remain separate private evidence.

#### Scenario: Launch pointer
- **WHEN** a slot requires a phase brief
- **THEN** store it privately under `$RECORDS_ROOT/changes/<change_id>/` and deliver only the qualified literal single-line pointer of at most 500 characters

#### Scenario: Mixed checkpoints
- **WHEN** a batch contains a freeze-ready approval and a finish-ready decision
- **THEN** match the former to exact planCommit and planDigest and the latter to the exact candidate. Check change_id, unique decision_id, action, stage, freshness and separate action authority for each
- **AND** reject the whole batch before publication or input on a stale, duplicate, future, mismatched, replayed or shared grant, including a missing required execution or finish grant

#### Scenario: Atomic publication for one or more recipients
- **WHEN** each admitted slot reaches publication
- **THEN** atomically publish and read back its own complete `$RECORDS_ROOT/<change_id>/supervisor-decision.json` before a literal one-line relay of at most 650 characters
- **AND** immediately before every input revalidate action authority, grant freshness, applicable leases and claims, current checkpoint and exact live session binding against independent evidence
- **AND** honor tighter adapter limits, reject controls and overflow without truncation, and require native delivery verification and independent Driver authority checks

#### Scenario: Authority lapses before input
- **WHEN** authority, a grant, lease or claim expires or is revoked after admission or atomic publication
- **THEN** withhold input even for an unchanged terminal, hold the slot and preserve any published decision for reconciliation

#### Scenario: Publication interrupted
- **WHEN** replacement fails or readback differs
- **THEN** send nothing for that slot, expose no partial JSON and retain prior successful decisions without rebroadcast

### Requirement: Guardrail Fitness Audit
The Supervisor SHALL include a Guardrail Fitness Audit in Q5 of every private wave retrospective, keeping the seven questions and recording remaining headroom alongside time and spend. Separate measurement states (`measured`, `not_applicable`, `unavailable`) from wave-level dispositions (`no_action`, `monitor`, `split_by_domain`, `propose_cap_revision`, `hold_for_evidence`), documented concisely in `self-improvement-loop.md` using the state, metric-class, and precedence rules defined below.

#### Scenario: Select Q5 evidence and candidate scope

- **WHEN** the Supervisor gathers guardrail evidence for a wave
- **THEN** Q5 SHALL inspect the retained `check-candidate.mjs --json` measurements (`packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, `recursive_cleanup_retries`, and `blacksmith_wall`), `warnings` and `headroomAlerts`, the digest-bound `auditCandidateHeadroom` (`recap.headroom`) evidence in `wiki-wave-recap.mjs`, and the companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates.
- **AND** in a multi-change wave, Q5 SHALL measure the final integrated revision containing all shipped members using the single `candidate_headroom` pin keyed by the last integrated wave member's `change_id`. Because `observeGateRow` verifies each projected spec row's `change` field against that pinned `change_id`, the `candidate_headroom` capture SHALL hold projected spec rows only for the pinned member and Q5 SHALL read any earlier unarchived members' projected spec measurements from `archive_projection` details in the retained candidate report.
- **AND** when `check-candidate.mjs` is adopted, verify all five `wiki-heartbeat.mjs` metrics (`skill-files`, `script-bytes`, `spec-bytes`, `skill-md-bytes`, `skill-md-lines`) via `auditCandidateHeadroom` (`recap.headroom`, `status: "measured"` with `clear`/`warning`/`over-limit` rows), rather than `wiki-heartbeat.mjs` `signals` (which emits crossings only and skips on `dispatch`). Empty warning arrays alone do not prove coverage.
- **AND** verify `recursive_cleanup_retries` (`status: "passed"`, advisory in `headroomAlerts` above 100 ms `cleanupScanThresholdMs`) and `blacksmith_wall` (`checkBlacksmithWall`, advisory in `headroomAlerts` above 200,000 ms `ciBlacksmithWallWarnMs` and 240,000 ms `ciBlacksmithWallMaxMs`, separate from `ci-supply-chain`'s 300-second `ciBlacksmithJobMaxSeconds` hard limit).

#### Scenario: Classify measurement state and near-miss bands

- **WHEN** evaluating each required gate or metric
- **THEN** record `not_applicable` for any gate, suite, or derived audit not adopted by the bound project (for example, `tests/test-shards.mjs` when absent, or `check-candidate.mjs` along with its derived `recap.headroom` audit, `tests/documentation.test.mjs`, and `tests/claude-packaging.test.mjs` in an external adopter that omits them) and exclude it without forcing `hold_for_evidence`.
- **AND** record `unavailable` when any adopted gate or required `recap.headroom` measurement is missing, unreadable, or invalid.
- **AND** for below-threshold or warning-only paths (`no_action`, and `monitor` within maximums), require `ok: true` and `status: "passed"` on adopted `check-candidate.mjs` checks paired with passing companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates to prove below-threshold compliance for `README.md` and Claude descriptions even when raw counts are omitted.
- **AND** apply `delivery-wiki` `headroom_near_miss` bands: warning through maximum inclusive for metrics with an advisory warning, and an empty near-miss band (`clear` at or below maximum, `over-limit` above it) for metrics without an advisory threshold (`README.md` lines, Claude description characters, compatibility sibling bytes).

#### Scenario: Derive Q5 wave and per-finding dispositions

- **WHEN** all applicable measurements are evaluated
- **THEN** record each finding's measurement, threshold, external or internal origin, and per-finding disposition, and compute the single wave-level Q5 disposition by strict precedence: `hold_for_evidence` > `split_by_domain` > `propose_cap_revision` > `monitor` > `no_action`.
- **AND** reserve `monitor` for manageable near misses within a maximum, verified non-failing candidate advisories (`>900`-line scripts without a hard maximum, `recursive_cleanup_retries` > 100 ms, or `blacksmith_wall` advisories above 200,000/240,000 ms separate from `ci-supply-chain`'s 300s hard cap when no domain split is warranted), and `over-limit` findings on non-splittable platform or structural caps (`README.md`, Claude description, `AGENTS.md`, compatibility sibling files, `SKILL.md`) with a mandatory remediation note while preserving the hard failure.
- **AND** record `split_by_domain` for warranted splits or `over-limit` findings on still-valid splittable caps (`skill-files`, `script-bytes`, `spec-bytes`). On any over-limit path (isolated fixtures as well as shipped or unshipped waves), a complete `check-candidate.mjs --json` report or companion gate (`tests/documentation.test.mjs`, `tests/claude-packaging.test.mjs`) failing solely on the expected over-limit size, package, or platform check counts as valid `measured` evidence for the resulting `monitor` or `split_by_domain` disposition.
- **AND** reserve `propose_cap_revision` exclusively for a verified warning or over-limit finding caused by an obsolete internal threshold—defined by observable evidence that no external/platform constraint and no documented current safety, performance, or reviewability rationale supports it (defaulting to still-valid absent such evidence)—and escalate via `wiki-delivery-sync` intake without changing caps in flight, compressing prose, or combining unrelated code.

#### Scenario: An advisory warning has no hard maximum

- **WHEN** a verified measurement triggers an advisory warning for a metric without a hard maximum, such as a 901-line script under 50,000 bytes
- **THEN** Q5 SHALL record the warning separately, identify its origin and document the assessment. For scripts above 900 physical lines, Q5 SHALL read the `check: "byte_caps"` advisory that `check-candidate.mjs` emits in both `headroomAlerts` and `warnings` in the candidate JSON. Assess whether to split by domain. The line count alone never fails the gate or counts as `headroom_near_miss` or over-limit.
- **AND** record `monitor` or `split_by_domain` for a verified advisory that requires no threshold change. Exactly 900 physical lines trigger no line-count warning.

#### Scenario: Growth stays below the warning threshold

- **WHEN** all applicable candidate check statuses (`packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, `recursive_cleanup_retries`, and applicable `blacksmith_wall`), companion `tests/documentation.test.mjs` and `tests/claude-packaging.test.mjs` gates, and either all five `wiki-heartbeat.mjs` metric kinds via `auditCandidateHeadroom` (`recap.headroom.status === "measured"` with `clear` classifications across all measured items, including when an eligible `Next` brief exists) or `not_applicable` for `check-candidate.mjs`, its derived `recap.headroom` audit, and unadopted companion gates in an external adopter are verified, no warnings, advisories or near misses occur and no hard limits are exceeded, for example when a package grows from 40 to 45 files with a warning at 46 and a maximum of 150
- **THEN** Q5 SHALL record verified remaining headroom (105 files in this example, verified below-threshold status for metrics whose raw counts or near-miss bands are omitted/empty when healthy, or `not_applicable` when unadopted), the external or internal origin of each constraint and a `no_action` disposition, including for manual waves.

#### Scenario: Evidence is incomplete
- **WHEN** any required candidate or heartbeat measurement is `unavailable`, incomplete or unverifiable
- **THEN** record `hold_for_evidence`, identify the evidence gap and infer neither spare capacity nor authority to change policy.

#### Scenario: Resolve a mixed wave without losing individual findings

- **WHEN** a verified 901-line advisory needs no split and a package reaches 151 files under a still-valid cap
- **THEN** retain `monitor` for the advisory and `split_by_domain` for the package and wave. Preserve the package failure.
- **AND** if a required metric is missing, record `hold_for_evidence` for the wave while keeping the measured findings.

#### Scenario: Preserve the seven retrospective questions

- **WHEN** the Supervisor renders the private retrospective guidance as CommonMark
- **THEN** the audit, decision table and examples belong to item 5, with questions 6 and 7 continuing the same ordered list. Q1 retains the hosted CI timing audit.
