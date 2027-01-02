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

### Requirement: Supervisor guidance for verifier findings and PR fixes
Supervisor reference SHALL cover in-grant local verifier trust triage & targeted PR-fix delta review
#### Scenario: Verifier finding
- WHEN local verifier finding assessed
- THEN Local-CLI Trust-Boundary Filter: logic/integrity/custody defects vs out-of-model remote trust objections; keep evidence/disposition authority; fix genuine defects with regression tests; objections can't clear them
#### Scenario: Packet spillover
- WHEN scoped PR-fix review may need two delta packets
- THEN show ≤2-packet request under original scoped grant/cap/review/finish rules; keep exact scope/spend reservation/proof/separate retry authority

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

### Requirement: Order wave publication
For N≥2 Supervisor SHALL publish in order & reconcile one protected archive after all merges
#### Scenario: Wave closeout
- WHEN wave candidates ready
- THEN rebase on proved target; renew exact-head gates/review; publish with `Refs #<issue>`; verify merge pre-advance. Need batch authority, fresh independent read-only Direct-CLI worktree review of exact closure SHA, per-member acceptance

### Requirement: Serialized repository integration

Refinery SHALL hold one private claim per canonical repository through clean rebase with approved companions, exact-head gates, merge proof and green main CI. Claimant or authorized operator may abandon with logged reason.

#### Scenario: A candidate tries to advance
- **WHEN** another owns the claim or evidence is invalid or missing
- **THEN** retain custody and block advancement and normal release

#### Scenario: Queue front
- **WHEN** refreshing PR identity, head, base, checks, reviews, threads and governance under lock
- **THEN** require CLEAN, green required checks, satisfied reviews, zero unresolved threads and PR head matching worktree HEAD, gates and independent APPROVE for frozen plan and actual scope. Merge with --match-head-commit <sha>
- **AND** for BEHIND reserve one authorized rebase durably before acting. Recheck gates, independent review and all evidence afterward. Hold on conflict, drift or repeated lag

#### Scenario: External ownership
- **WHEN** merge_authority is external
- **THEN** verify clean upstream handoff, exact cross-fork PR and contributed/ move before retiring timers. Never merge or ship

### Requirement: Measured improvement admission
Heartbeat advice SHALL pass existing grant/custody/governance/dispatch. Supervisor SHALL bind metric/baseline/target pre-promotion; recommend merge only on comparable measurement/passing regression gates
#### Scenario: An improvement misses its target
- WHEN comparable evidence misses target or shows regression
- THEN halt promotion; revert/close within authority

### Requirement: Async governance decisions

Supervisor SHALL serialize private atomic Decision Card updates, accept only exact active cards and allowed codes, and block new claims and legacy dispatch on any pending card. Optional Hermes supervision requires live qualification and preserves Direct-CLI review.

#### Scenario: An async reply is absent or invalid

- **WHEN** notification fails or a reply is unknown, expired, replayed or mismatched
- **THEN** leave the card pending without approval

#### Scenario: The operator returns a verified reply

- **WHEN** an exact pending card and bound option are proved
- **THEN** record the selection once under existing phase grants
- **AND** enforce requireRemoteBindings on remote replies, cancellation and reuse of resolutions

#### Scenario: An existing tick wave has a pending decision

- **WHEN** considering a frozen member for dispatch
- **THEN** check all pending cards. Only explicit slot scope bound by changeId to another verified member permits this dispatch under otherwise valid authority
- **AND** treat missing scope as wave scope and hold on invalid or uncertain bindings

#### Scenario: Concurrent decisions resolve out of order

- **WHEN** two slots and a wave require input
- **THEN** permit one pending card per distinct slot changeId and one concurrent non-slot card. Reject duplicates on creation and read
- **AND** reserve the sum of maximum reply growth for all pending cards on every update or reject without publication
- **AND** target exact IDs regardless of position. Reject ambiguous implicit selection and retain earlier pending cards after later resolutions
- **AND** enforce latest resolved wave and applicable slot outcomes independently. A later wave proceed for the same change cannot override a slot halt

#### Scenario: Association interrupted

- **WHEN** a slot first enters a hold
- **THEN** persist its deterministic incident ID before card creation. Atomically reuse its exact card even if resolved before retry and reject ambiguous matches
- **AND** keep the ID until verified reconciliation clears the hold. A later incident requires a distinct ID and card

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
`--preflight` SHALL report PROJECT.md merge_authority, private 0700 RECORDS_ROOT, grant.json validity and _meta/local.md binding together in text or JSON without writes or dispatch. When a verifiable OpenSpec store binding is configured, it SHALL append a read-only `openspec_store` check appropriate to its mode and fail closed with redacted actionable remedies if unverifiable.

#### Scenario: Multiple blockers
- WHEN storage is missing or unsafe and the binding is missing
- THEN fail with redacted remedies for every failed or blocked check and leave the grant unread; if the vault or installed wiki helpers are unverifiable, return the existing four-check output unchanged without appending a store check.

#### Scenario: Ready
- WHEN all four checks pass, including claim and decision root matching, and any configured store check passes
- THEN exit zero without granting authority or skipping startup checks.

#### Scenario: No store binding
- WHEN no external, pointer, shadow or grant store binding is configured
- THEN preserve the existing four checks and their output compatibility.

#### Scenario: Bound external or pointer store is valid
- WHEN installed wiki store resolution establishes a consistent external or product shared/dedicated pointer binding, including a root-only binding resolved from store metadata or a valid optional grant ID, and a valid read-only registry lists that ID with an existing directory matching any bound root
- THEN report the store check as passing.

#### Scenario: Bound external or pointer store cannot be verified
- WHEN the store list fails or is malformed, the resolved ID is missing or unregistered, its registered path is stale, missing, inaccessible or not a directory, the registered root differs from a bound root, or a grant ID conflicts with a project, private local or product pointer binding
- THEN fail preflight with a redacted actionable remedy without writes or dispatch, including for root-only and pointer bindings.

#### Scenario: Shadow store is valid
- WHEN existing store ownership rules identify a shadow store through vault `projects/<project>/openspec/specs`, or through archive-only `projects/<project>/openspec/changes/archive` after final retirement without an external store, with no `grant.store_id`, and the vault-contained `projects/<project>/openspec` directory is usable
- THEN report the store check as passing without requiring a registry ID or store listing.

#### Scenario: Grant-bound shadow store matches
- WHEN `grant.store_id` is the sole ID binding, no external root, mode or repository pointer is configured, its unique valid registry entry resolves to the canonical vault project root, and the vault-contained `projects/<project>/openspec` directory is usable
- THEN report the store check as passing as a verified vault shadow store.

#### Scenario: Grant-bound shadow store cannot be verified
- WHEN a grant-bound shadow registration is missing, invalid or unusable, its root collides with the repository, vault root or another project, or its matching vault-contained `openspec` directory is unusable
- THEN fail preflight with a redacted actionable remedy without writes or dispatch; other registered roots follow external-store verification.

#### Scenario: Shadow store is unusable
- WHEN an identified shadow store's vault-contained `projects/<project>/openspec` directory is unusable
- THEN fail preflight with a redacted actionable remedy without writes or dispatch.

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

### Requirement: Private patrol

Enrollment and single-pass patrol SHALL be idempotent and preserve trust and grants. Serialize and validate owner-private, link-free records outside Git.

#### Scenario: Patrol

- **WHEN** authorized to launch, enroll or unenroll
- **THEN** validate project, vault, records and optional bus bindings. Persist approved host_sha256 and grant_sha256 in $STATE_ROOT/registry.json. Preview Linux, cron, Windows and Herdr/Orca schedules without launch or installation
- **WHEN** briefs, bus or read-only issue and PR polling signal changes
- **THEN** require trusted admission, custody and live grant before tick. Comments grant no authority
- **AND** pause, expired or exhausted grant or missing evidence blocks launch. Any pending card blocks ordinary patrol
<!-- drop-only: Patrol -->

#### Scenario: Frozen peer recovery

- **WHEN** observing a stall, reserving, launching or taking over with pending cards
- **THEN** restrict isolation to direct tick and interactive recovery for eligible peers in the verified claimed wave. Recheck every card and member at each boundary
- **AND** block on wave, omitted, malformed or foreign scope, unsettled updates, uncertain membership or no eligible peer. Never release a held slot

#### Scenario: Lost supervisor

- **WHEN** reconciling live observations without event replay or journal respawn
- **THEN** preserve live work. Verify host pin, PID, start and containment before signaling overdue work. Require full exit before replacement. Hold on uncertainty or three restarts in 15 minutes
- **AND** retain hc attempt UUID before launch and terminal identity afterward, process group and start evidence for direct and app-server Drivers
- **AND** optional loopback GET /api/v1/state exposes only safe project keys and status. Reject writes and nonlocal binding

### Requirement: Pipeline configuration

Private pipeline edits SHALL require deterministic compilation, preview, explicit atomic apply and snapshot rollback. Reject ambiguity and unsupported requests.

#### Scenario: Pipeline

- **WHEN** adding, removing or reordering steps
- **THEN** validate graph, adapters, roles, read-only constraints, effort, model, timeouts and invariants. Show both graphs, exact diff and authority delta
- **AND** reject lost gates, roles, rejection cancellation or safeguards. Require explicit confirmation for broader remote writes, deploy or spend without granting authority or relaxing approvals
- **AND** explain missing schema and authority for post-ship deploy or stages beyond the fixed seven. Produce no patch or write
- **AND** refuse apply or rollback during runner.lock, tick lock or unclosed wave. Revocation remains immediate without cancellation
- **AND** rollback requires preview, explicit request, snapshot and authority delta revalidation and concurrency checks. Leave pipeline.json intact on failure

### Requirement: Govern frozen parallel tick dispatch

Tick SHALL observe and reap even under holds. Before each mutation or dispatch recheck both pauses, grant identity, expiry, wave and wall limits, phase authority and decisions.

#### Scenario: Exclusive engine per grant
- **WHEN** admitting or dispatching under shared claim exclusion
- **THEN** allow only one engine. Block on active legacy state.json, runner.lock, unresolved change or grant claims or uncertain custody
- **AND** require full exit plus verified finish or explicit authorized abandonment. Preserve settlements and costs. Reject legacy starts and resumes after cutover

#### Scenario: Governance changes mid-tick
- **WHEN** a card targets one slot
- **THEN** allow only eligible peers in the claimed wave
- **AND** hold all for wave or omitted scope, invalid governance, pause or expiry

#### Scenario: Interrupted admission
- **WHEN** admitting disjoint briefs
- **THEN** verify all earlier grant closeouts or resume the open wave or hold
- **AND** freeze grant_id, wave_ordinal, ordered members and started_at in waves/<wave_id>.json before now/ moves
- **AND** count each file once against max_waves, resume without backfill and serialize wiki writes

#### Scenario: Competing work
- **WHEN** reserving or dispatching
- **THEN** enforce portfolio max_drivers and exclude case-normalized path overlaps with peers and active or recovering slots on the same origin
- **AND** verify actual Git diff against scope_paths before review. Hold on ambiguity or escape

### Requirement: Settle and close each frozen wave once

Tick SHALL verify settlement and closeout by wave_id before another claim.

#### Scenario: Terminal membership
- **WHEN** settling frozen members
- **THEN** require merged PR state and merge commit for shipped including squash, never ancestry alone, verified handoff for contributed-external or explicit operator decision for parked

#### Scenario: Lost closeout acknowledgement
- **WHEN** all members settle
- **THEN** verify archive and brief-ship for shipped members, mandatory wave-recap Q1 through Q7 with hosted CI timings, pitfalls audit and friction-key deduplicated inbox relay
- **AND** skip verified outputs, resume only proven missing authorized work and hold on conflicting or incomplete evidence

### Requirement: Admit Core batches before mutation
Before effects the Supervisor SHALL validate the full ordered `--wave-launch` or `--batch-grant` request. Advice, selection, files and triggers grant no authority.

#### Scenario: Last slot conflicts
- **WHEN** any launch lacks confirmed project and wave selection, verified checkout and base, current brief identity, applicable live leases and claims, readiness or separate phase authority
- **THEN** reject the whole wave before effects
- **AND** reject unresolved overlap after verified parallel_companions exceptions in overlap-check against peers and all active Now Drivers

#### Scenario: Single Wave-Train wave consumption
- **WHEN** checking `--wave-launch` under Wave-Train
- **THEN** require a fresh dedicated `grant_id` at adoption. Reconcile starts with all trusted grant history before counting. Before effects reject mixed routes, missing required starts, conflicting starts and any new `wave_id` at zero balance
- **AND** atomically record each admitted start once before slot effects, preserving sealed `grant.json`. Later slots and authorized recovery reuse that start even at zero

#### Scenario: Preview either mode
- **WHEN** given `--dry-run`
- **THEN** report deterministic actions and pending live checks without subprocesses, writes, claims, sends or readiness grants
- **AND** in preview and execution, `--json` exposes ordered slot outcomes and required follow-up without private paths, payloads, terminal contents or credentials, including on errors

#### Scenario: Ambiguous request
- **WHEN** a request contains unknown or duplicate keys, mixed modes, aliases, arbitrary argv or duplicate targets
- **THEN** reject before effects and return redacted errors in request order with `--json`

#### Scenario: Preview cannot authorize execution
- **WHEN** a grant expires after preview
- **THEN** ignore cached proof, repeat live admission and reject before effects

### Requirement: Recheck each Core slot
Before each slot mutation or launch the Supervisor SHALL recheck active Now inventory, overlap, leases and claims, readiness, worktree state, placement and grants.

#### Scenario: Later slot loses admission
- **WHEN** a new Now conflict appears for slot two after slot one completes
- **THEN** halt before mutating slot two, report slot one as completed, slot two as held and later slots as unattempted, with no rollback or automatic replay

#### Scenario: Interrupted dispatch
- **WHEN** an effect fails or its result is uncertain
- **THEN** stop with a nonzero result distinguishing completed, held and unattempted slots, preserve private evidence and require reconciliation without cleanup or automatic replay
- **AND** after launch or unblock, even if uncertain, require same-turn arming and readback of at most one outstanding monitor per original Driver and request

### Requirement: Deliver opaque concurrence notices
Supervisor and Stall-Guard SHALL restrict external sends to enrolled, pending, unexpired scope-drift, cap-exhaustion, security-disposition and governance-stop cards. Delivery SHALL grant no authority.

#### Scenario: Explicit or automatic dispatch
- **WHEN** a caller requests webhook or Hermes delivery
- **THEN** require pushEnrolled true and an exact live grant-pinned transport, kind, channelBinding and responderBinding match immediately before claim
- **AND** reject legacy or stale routes without attempting delivery or changing existing reply and cancel checks

#### Scenario: Gateway or injected delivery
- **WHEN** any external route receives a card
- **THEN** send only schemaVersion 1, cardId, projectDigest and changeDigest (first 12 SHA-256 hex digits each), gateType, status, createdAt, expiresAt, channelKind and options containing only code, recommended and outcome
- **AND** use null for missing expiry and outcome, keep enrollment and push state private even in local displays and require both matching 64-hex bindings for forwarded replies

#### Scenario: Destination selection
- **WHEN** selecting a webhook or runtime Hermes gateway
- **THEN** match the canonical URL digest, allow HTTPS or loopback HTTP only and prefer DECISION_GATE_HERMES_WEBHOOK over DECISION_GATE_HERMES_TARGET
- **AND** leave unconfigured or target-only runtime routes unclaimed. For injected Hermes require a matching immutable platform ID and target digest before claim
- **AND** The immutable destination syntax `^(?:telegram:-?\d+|discord:\d+|slack:[CGD][A-Z0-9]{8,24})$` always applies to injected Hermes sends, and `card.channel.kind === "cli"` waives only the prefix-to-kind equality check (`telegram:` / `discord:` / `slack:`).

#### Scenario: Receipt validation
- **WHEN** posting once without redirects under a 10 second deadline
- **THEN** require 2xx and at most 16 KiB, rejecting malformed nonempty JSON, skipped true and ok false as transport-failed
- **AND** For every nonempty 2xx body from either webhook or Hermes gateway, require a plain JSON object satisfying `typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)` before checking receipt fields. Treat null, arrays and bare scalars as `transport-failed`.
- **AND** accept empty bodies only for generic webhooks. Hermes requires JSON with ok true or a truthy message_id and rejects explicit ok false even with a message_id

### Requirement: Serialize external delivery attempts
The private ledger SHALL permit at most one external attempt per card across all callers.

#### Scenario: Concurrent dispatch and settlement
- **WHEN** local checks pass and no attempt exists
- **THEN** atomically claim under lock and charge 256 bytes per active claim on every write through resolution or cancellation
- **AND** release all ledger and tick locks before I/O, finalize sent or failed with bounded lock retries and release only that completion reserve. Never resend claimed, sent or failed cards

#### Scenario: Interrupted delivery
- **WHEN** any reconciliation or explicit dispatch starts, even without a route or environment
- **THEN** first sweep every card under lock and fail claims older than 60000 ms with abandoned-claim-unknown regardless of decision status or expiry, releasing their reserves without resend

#### Scenario: Patrol completes a row
- **WHEN** interactive patrol or a child tick ends, a row is held, controls pause or exhaust work, or checks throw
- **THEN** reconcile independently after lock release with verified private custody and watchdog environment, including holds created this pass
- **AND** expose sanitized pushAlertError in row and summary without changing recovery observation identity or local alerts

#### Scenario: A custom host stalls during patrol reconciliation
- **WHEN** a row needs externalPush from runner-host.mjs
- **THEN** use the same verified Node child probe as the tick with stripped environment, bounded output and a hard 2000 ms timeout
- **AND** on timeout or failure report pushAlertError, preserve the hold and local attention, skip the claim and continue processing subsequent rows
