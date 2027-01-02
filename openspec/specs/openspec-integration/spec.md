---
metadata_version: 1
artifact: spec
capability: openspec-integration
---
# openspec-integration Specification

## Purpose
Govern controlled delivery from OpenSpec planning to closure.

## Requirements

### Requirement: Explicit workflow authority
Package SHALL honor adopted scope. Install grants no authority; no parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills/records
- THEN keep
- WHEN planning-only
- THEN isolate scaffolds per plan-commit policy. Separate executor/task/publish/integrate grants
#### Scenario: Router chaining
- WHEN router/opt-in Lifecycle Actions advise/run
- THEN no Git/GitHub/ticket/spend/publish grant. ULIDs/charter-v1 review/frozen approval/Driver-only task+Git writes. Separate `/openspec-delivery finish` to archive. Name missing skills, block dependents
#### Scenario: Optional presets and dedicated checkouts
- WHEN a project opts into OpenSpec 2.4.2 presets or dedicated stores
- THEN require operator-reviewed preset pins and reject older clients that silently ignore links. Preset rules and actions grant no Git, GitHub, ticket, spend or publication authority
- AND isolate parallel work only with verified bindings. Stop on broken store configuration and keep repository `tasks.md` authoritative with Driver-only task and Git writes
#### Scenario: Non-interactive update preview
- WHEN automation inspects `openspec update --dry-run --json`
- THEN require boolean `asks` to indicate whether interactive update would prompt. Preview grants no writes

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided plan or immutable Goal-First contract. Review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN approved Task-Guided task/gate change
- THEN void digest except checkbox progress
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN bar stale review. Finish reuse: prove task-child/PR-fix/reviewed rebase, successor gates, authority. Log SHAs/proof
#### Scenario: Changed Goal Contract
- WHEN approved outcome/scope/invariant/exclusion/gate/grant edits
- THEN revoke approval

### Requirement: Truthful integrated evidence
Post-merge receipts SHALL prove exact-revision passes/candidate ancestry/conservative freshness.
#### Scenario: Independent clone
- WHEN another clone has required objects
- THEN validate without shared Git common dir
#### Scenario: Failed or stale verification
- WHEN gates fail or later product edits lack proof
- THEN deny receipt; no repair/discard

### Requirement: Isolated package choice

The distribution SHALL ship four isolated bundles containing nine canonical skills, each in exactly one bundle. Orchestration and delivery operations remain separate opt-ins. Intent-driven testing requires explicit adoption by the target project. Existing bundles SHALL gain no prerequisites, selections, activation or second-phase skills.

#### Scenario: Complete package inventory

- **WHEN** the distribution builds full ZIPs and endpoints at canonical versions
- **THEN** the byte-identical OpenSpec ZIP for `openspec-development` contains only `openspec-delivery`, `openspec-next`, `git-commit-message` and `capability-wireframes`
- **AND** `autonomous-orchestration` contains only `autonomous-implementation-review`
- **AND** `delivery-operations` contains only `release-train-supervisor` and `wiki-delivery-sync`
- **AND** `intent-driven-testing` contains only `openspec-spec-as-source` and `test-driven-development`
- **AND** version bumps stay synchronized across marketplace, metadata, tests and documentation

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL only document/review, confer no spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN offline/unauthorized
- THEN `github_issue: null` pending approval. No PRs/invented issues
#### Scenario: Overlapping specifications
- WHEN active changes share spec
- THEN reconcile explicitly pre-merge

### Requirement: Risk-focused documentation issue
Adopted, authorized proposals SHALL use risk template; create/reuse one verified issue preapproval. No ISO/IEC 27001 claims/issue writes at install/metadata migration.
#### Scenario: Issue content and approval
- WHEN documenting/approving
- THEN record impact/authorization/request/blast radius/risk/authority. Omit `tasks.md`/prospective review/merge/closure. Editable issue. Approval binds retained revisions

### Requirement: Change name is the identity
Paths/issues/PRs/evidence SHALL retain full name/`change/<full-name>` through review.
#### Scenario: Proposal or resume
- WHEN naming/resuming
- THEN mint `<slug>-<lowercase-ulid>` once pre-scaffold or reuse for worktree/branch/change/issue. Check brief format/active+archive collisions. Ask if unclear. No write grant
#### Scenario: Lookup and citation
- WHEN resolving/citing
- THEN resolve name/path/branch read-only; reject bad input/repeated flags/discovery symlinks. Cite full name/optional role; actual archives, no active/guessed links
#### Scenario: Second clone
- WHEN another checkout edits capability
- THEN stop and reconcile under any name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review+finding disposition. Finish reuse: independent task-child/PR-fix/reviewed rebase proof.
#### Scenario: Implementer reviews itself
- WHEN no independent reviewer
- THEN bar merge/deletion
#### Scenario: Reviewed candidate rebase
- WHEN rebased HEAD
- THEN list SHAs and lineage/successor gate/authority proof, else exact-HEAD review

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Validate frontmatter-free delta paths separately. Digest identity/navigation in plan. Omit progress/approval/PR state.
#### Scenario: Identity and validation
- WHEN reading issue
- THEN proposal-only full URL, reapprove edits
- WHEN archive
- THEN keep change identity/capability-only specs. Query vault archives, no second tracker
- WHEN duplicate keys/bad types/unknown fields/path conflicts/delta frontmatter
- THEN refuse read-only. No repair/bypass
#### Scenario: Scenario list bullets
- WHEN current-spec/active-delta scenario unfenced
- THEN bar malformed WHEN/THEN/AND: bad/no bullet, no bullet space, suffix colon
- **AND** skip archived deltas

### Requirement: Short bounded delivery invocations
Adopters SHALL allow orchestrator setup/bootstrap/gates/task writes/previewed autonomous commits under approved local scope/Operator limits.
#### Scenario: Next approved local group
- WHEN Task-Guided openspec-next verified
- THEN reconcile tasks/approval/deps/interruptions. Advance one eligible pending group per inherited policy. No inferred approval/remote writes/other changes
#### Scenario: Inspect or restricted execution
- WHEN inspect/no commits
- THEN read-only, keep dirty work, claim no clean candidate. Bar ambiguity/no approval/ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN adopted `/openspec-delivery finish <name>`
- THEN resume granted protected publish/integrated gates/factual receipt/archive/acceptance-bound issue closure/clean retirement. Skip merged work, gate new HEAD. Failed lineage: exact-head review. No branch deletion/bypass/release/next change
#### Scenario: Next approved local goal
- WHEN verified local Goal-First grant
- THEN dedicated worktree under limits/budget; local gates/fresh independent review/commit preview. No task prompts

### Requirement: Context-aware next steps
Non-terminal Next-Step Footer SHALL derive 1 ready input or 2–4 choices from versioned status/evidence. No policy text.
#### Scenario: Inspect a checkpoint
- WHEN inspect/stop
- THEN change/mode/branch/HEAD/frozen digest/attempt/checkpoint/handoff/PR/checks/P1–P8/first unmet predicate/restrictions/invariants/drift/gaps/next action. Read-only inspect/init. Separate paid probe/profile edit grants
#### Scenario: Resume in context
- WHEN boundary/context limit/wait rotation
- THEN standalone change/state/worktree/records starter. Keep predecessor pending successor HEAD/digest/ownership/pane/grant proof. Rotation requires safe settlement+separate grant
#### Scenario: Blocked route
- WHEN missing package/binding/blocked phase
- THEN predicate/safe choice/proof. No substitutes/launches/profile edits

### Requirement: Restricted Git child environment
Evidence/workspace helpers SHALL pass only documented inherited values. Bar topology/command-config overrides pre-Git, even empty.
#### Scenario: Overrides and unrelated values
- WHEN forbidden override (incl. Windows case)
- THEN fail unread pre-Git
- WHEN unrelated credential/execution inputs
- THEN neither read nor forward. Credential-free getter/child proof
#### Scenario: Platform-specific names
- WHEN allowed name
- THEN fold Windows case, bar ambiguous aliases. Exact Linux/macOS case. Native proof

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward set trusted selectors `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_CONFIG_NOSYSTEM`. No override injection/sandbox claims.
#### Scenario: Fixture and default configuration
- WHEN selectors set/disable fixture config
- THEN pass even empty; no fallback
- WHEN unset
- THEN keep unset; trust executables/home/config paths/Git config

### Requirement: Preserved Git integrity controls
Keep fixed replace-object/optional-lock controls, neutral fsmonitor, topology/identity/ancestry/dirty-work checks. Refusal SHALL bar repair/discard/redirect.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited conflicts
- THEN child: `GIT_NO_REPLACE_OBJECTS=1`/`GIT_OPTIONAL_LOCKS=0`/`LC_ALL=C`/neutral fsmonitor
- WHEN integrity fails (incl. replace refs/grafts)
- THEN refuse, keep work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute/normalized/canonical, overlap-checked, free of C0/DEL/symlinks.
#### Scenario: Control-character equivalence
- WHEN all UTF-16 units/Unicode samples vs original rule
- THEN same <32 or 127 refusal; keep independent checks

### Requirement: Complete-package security acceptance
All nine complete packages listed in `CONTRIBUTING.md` SHALL pass unchanged trusted community scans and negative controls within the grant. Forbid exclusions, suppression, bypass and prototype-only scans.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes, full package fails
- THEN no acceptance, keep failures
#### Scenario: Clarified authorization wording
- WHEN scanner flags issue authority
- THEN need adoption+bounded issue writes; no other install/planning effects
#### Scenario: Candidate acceptance evidence
- WHEN candidate
- THEN verify inventory/versions/docs/full scans/native Linux/macOS/Windows/independent exact-candidate review. Bar native proof gaps/open findings/simulation/release substitutes

### Requirement: Bounded breaking-upgrade discovery
Pre-lock planning SHALL permit bounded disposable local probes of declared breaking dependency/runtime/CLI assumptions.
#### Scenario: Observe real behavior
- WHEN conflicting/missing evidence
- THEN isolate credential-free HOME/USERPROFILE/XDG_CONFIG_HOME/caches. No source/profile writes/execution acceptance/external authority

### Requirement: Structured preflight and delivery status
Preflight/policy/reconcile/status/verified handover SHALL emit deterministic JSON. Inspect preserves repo/profile/remote/workers. Paid/write checks need separate proof/grant.
#### Scenario: Read-only status
- WHEN --json
- THEN verified change/mode/state/candidateSha/planDigest/activeAttemptId/stopPredicate/contextHint/recommendedNextAction/uncertainty. Same proof/output. No advice execution
#### Scenario: Startup and recovery
- WHEN read-only preflight/resume
- THEN pre-dispatch P1–P8/readiness/candidate/custody/attempt gaps, verify integrated parent/package. Own paid-probe grant
#### Scenario: Sealed handover
- WHEN handover/active attempt readback
- THEN check seals/identity, reject gaps/mismatches

### Requirement: External verification authority and data boundary
External/paid runs/retries/tunnels/automation SHALL have exact target/exposure/cost/credits/count grants except eligible bounded auto-review or verified standing $0 finish triggers.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel/auto-test/retry
- THEN only approved runs/builds. Close all tunnels. Exclude source/credentials/live data/account operations
#### Scenario: Publication and preview
- WHEN granted push/preview may automate
- THEN precheck trigger grant/local UI gates/separate pre-merge preview pause approval

### Requirement: Exact candidate and bounded planning verification
Guards SHALL verify ignored inputs/clean disposable exact-SHA gates/safe custom identity at draft/freeze/review/readback/archive with shared finite plan file/entry/byte/depth/output caps.
#### Scenario: Candidate context contamination
- WHEN ignored input unapproved or evidence/checkout SHA differs
- THEN refuse pending clean isolated exact-candidate gates
#### Scenario: Inventory budget exceeded
- WHEN over cap or unsafe/incomplete read
- THEN no partial digest/planted fallback
#### Scenario: Intent-Driven artifact
- WHEN safe regular custom file (e.g. adr/0001-decisions.md)
- THEN bind equal draft/commit inventories/independent review/exact plan hashes/mode approval; drift voids identity. Archive relative paths/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN evidence/hidden paths/aliases/links/nonregular entries
- THEN approval/exports exclude evidence/ & hidden paths except root .openspec.yaml. Refuse unsafe entries; keep rules/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL prove qualified pair/claim/settlement/handover before gates/candidate/continuation. Orchestrator alone writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN openspec-next resumes
- THEN resolve full change/workspace, relay limits, pick eligible outcome/group by approval/authority/deps/budget/stops. No inspect launch
#### Scenario: Continue in native order
- WHEN settled handover matches, worker scope/invariants pass
- THEN orchestrator owns task/Git writes, gates approved work incl. Goal-First. Need accepted predecessors/fresh independent read-only exact-candidate acceptance
#### Scenario: Evidence or authority is missing
- WHEN unproved/restricted custody/handover/review/gates
- THEN keep candidate/attempt, name stop, bar dependents. Settlement grants no review/acceptance/wider authority/inline substitutes/publish
#### Scenario: Exact candidate receives an in-scope finding
- WHEN routine defect proved in grant
- THEN fix per cumulative group budget/tighter caps, gate & independently review exact successor. Stop on record gaps/exhaustion/material drift/containment failure. No invented acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN publishing roles/routes
- THEN list tested client/version/route/role+shipped package/version. Unqualified routes unsupported. Need bounded live grant/independent supervision/local passes/refusals

### Requirement: Native task completion admission
Adopting finish SHALL verify sealed exact-parent zero-waiver result+sole allowed task edit pre-admission. Separate review/gate SHAs.
#### Scenario: Accepted checkbox transition
- WHEN sole finish parent passes gates/zero-waiver admission and orchestrator ticks only accepted unchecked native tasks
- THEN tasks.md-only diff, mode/other bytes/digests intact. Need completion/promoted specs/clean disposable exact-head gates/readback/separate child-SHA finish grant. Log reviewed parent/accepted child/task IDs. Parent-bound review
#### Scenario: Unproved checkbox claim
- WHEN parent/review/waiver/task ID/transition/mode/diff/digest/current spec/exact-head gate proof fails
- THEN refuse, need normal exact-candidate gates/review

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL verify integrated mode/phase/ceilings/external host pin via durable accounting. Auto/separate grants. New budgets: tokens/explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified parent selects budgets
- THEN one durable cross-run ledger per change: finite review/packet/applicable token caps or tighter grants
#### Scenario: Concurrent or resumed automatic use
- WHEN eligible auto-launch
- THEN check identity/phase/host hash/scope, serialize pre-contact accounting, bar replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN unproved/exceeded phase/pin/bound/accounting
- THEN refuse except eligible cap increases via matching signed extensions within integrated ceiling
#### Scenario: Single-run authority
- WHEN admission/retry/inherited single-run policy
- THEN exact separate budget/exposure grant. No execution/approval/finish/profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness SHALL check exact candidate in standalone detached clone pre-final-review/PR push. Seal `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN required pre-review/push
- THEN bind cwd/target to clean standalone detached candidate clone. Run harness. Host checks seal/schema/ID/SHA/verdict. Both must pass. New SHA: rerun
#### Scenario: Reject a linked or mismatched checkout
- WHEN linked/attached/dirty/source-alias/wrong-SHA clone
- THEN no launch. Reject dirty/mismatched results
#### Scenario: Harness disabled
- WHEN disabled
- THEN existing independent review/protected finish rules apply
#### Scenario: Configured check needs separate authority
- WHEN data exposure/cost/automation trigger
- THEN separate prelaunch grant+independent review
#### Scenario: Repository-local harness example
- WHEN illustrating harness/standing $0 triggers
- THEN local Aikido/aikido_deep_review, detached clone/result contracts, linked-worktree `git ls-files` failure. Portable skills: no Aikido adapters/deps

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority/checkpoints/external settings/native schemas/protected closure.
#### Scenario: Current role and schema setup
- WHEN role/optional native schema setup
- THEN sync guide settings/routes/limits/fixture+live proof/decisions. Keep frozen native identity/evidence checks
#### Scenario: Review and closeout text
- WHEN finish guidance
- THEN exact-candidate harness setup/evidence+Aikido/trigger examples. Explicit issue closure after accepted integration/verified archive. No PR auto-close

### Requirement: Explicit external AI role configuration
Roles SHALL retain validated external bindings, non-review tuples/version policy and Direct-CLI client/model/optional effort/timeout/concurrency/accounting trust.
#### Scenario: Resolve a supported explicit binding
- WHEN enabled
- THEN verify approved CLI/OpenSpec opener deterministically. Non-AI harnesses own settings only
#### Scenario: Reject missing or unsupported role settings
- WHEN missing/ambiguous/overridden/unsupported or POSIX Core identity drifts
- THEN name failure and stop without fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL keep applicable audited floors/optional inclusive ceilings/exact pins/explicit comparison opt-outs.
#### Scenario: Compare observed versions
- WHEN comparison on
- THEN match version/range; keep identity/qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN explicit opt-out
- THEN version/audit record. Bar identity/settings/boundary failures

### Requirement: Moderated external host discovery and setup
Desktop discovery SHALL be fast/read-only/redacted. Preview external paths/exact bytes/raw SHA-256. Require matching confirmation to write.
#### Scenario: Discover installed or unavailable tools
- WHEN client/OpenSpec discovery
- THEN paths/versions/options/missing/unknown
- AND require private ancestry or proven sole group for POSIX user g+w
#### Scenario: Dry-run approved role choices before writing
- WHEN reviewer client/model/optional effort/timeout/packet concurrency chosen
- THEN preview minimal host/requested role+opener files. Ordinary auth: no relay/tier/home clone
#### Scenario: Refuse conflicting or changed destinations
- WHEN stale confirmation or repo/live profile/unsafe/unapproved path
- THEN keep files/profiles/credentials. No writes/inference/install
#### Scenario: Report the observed Grok version
- WHEN trusted installed Grok emits known version
- THEN report it, support legacy Implementer identity
#### Scenario: Stage an explicit alternative reviewer
- WHEN supported reviewer chosen
- THEN check client/settings, list blockers. No fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL keep behavior/security assertions/fixture isolation/explicit HOME. Test original-supervisor settlement+one handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolated launch/termination/original-attempt recovery/replay tests
- THEN distinguish live/exited launchers; original supervisor seals one late handover. No replay ESRCH/false success
#### Scenario: Isolated performance comparison
- WHEN 7 slow suites parallel, fixtures isolated
- THEN keep assertions, aggregate failures, each required test once. Compare ~8–12 s on documented same-class runner. If isolation varies: serial, log blocker

### Requirement: Operator-signed review cap extension
Host-retained Operator-signed grants SHALL bind exact plan/change/ledger. Raise eligible caps prospectively within original ceilings/scope; keep pinned USD meaning.
#### Scenario: Extend a partially consumed cap
- WHEN host checks signature/grant ID/window/frozen-plan digest/change/execution grant/ledger ID/eligible cap
- THEN record once, prospectively under ceilings. Keep accounting/uncertainty/restrictions/exact-candidate proof
#### Scenario: Refuse invalid or competing extensions
- WHEN invalid/stale/replayed/ambiguous/excessive authority/identity/ledger/caps
- THEN deny increase, serialize claims, stop if unfunded. Retry needs authority

### Requirement: Direct contained review launch guidance
Examples SHALL show standalone Node launch/exact bindings/held authority.
#### Scenario: Review invocation in Codex
- WHEN candidate/approach guide
- THEN `node …/review-candidate.mjs`. Check host permissions. Distinct offline prep/live admission/replay/readback
- AND Supervisor `run-readonly-review.mjs --host-auth` never replaces token-mode `tokenQualification` digest checks

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, keep pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate
- THEN check exports/shared bytes/versions/links/runnable examples. Sync README/root+skill contracts/Claude+OpenSpec install/workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Warn at 45,000 UTF-8 bytes and fail above 100,000 for each current and projected spec. Keep archives/essential documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins plan/run/finish reviewer
- THEN keep exact policy/pins/captures/zero-waiver checks/authority. Defaults need adoption. Migration blocks admission/finish: verify/keep minimal exact field, document where used. Bar mixed/unknown replay schemas

### Requirement: Intent-first operator prompting guidance
Tutorial SHALL teach intent-first prompts/bounded goals/briefs/exceptions/verified resumption.
#### Scenario: Short turns
- WHEN local proposal/delivery
- THEN 3–4 turns through protected finish: stops/separate approval+grant/`draft only`/`no commits`/`group 1`/`keep the worktree`/task-guided/explicit+policy/SHA checks (no paste/lookup)
#### Scenario: Briefs
- WHEN drafting
- THEN fail-closed goal fallback/invariants/adaptable assumptions/essential mechanisms. Separate plan/run acceptance/eligibility/stops from budgeted recovery. Read-only pin check pre-proposal
#### Scenario: Exceptions
- WHEN failure/handoff
- THEN Never Auto-Approves exact approval/scope/safeguards/spend/external grants/protected publication/post-release profiles. Bounded fixes/proved escalation+resume/settlement or ~60%-context rotation/reload after granted sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link tutorial's portable Codex CLI launch/approval troubleshooting.
#### Scenario: Scoped launch
- WHEN Codex launch
- THEN `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, /status writable roots, separate sandbox approval/delivery authority, preferred apply_patch/direct review-candidate.mjs, heredoc/redirect/compound prefix mismatches. Workspace-write network errors: approved `gh auth status` before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL seal all concurrent isolated gates' exact-SHA results/provenance.
#### Scenario: Capture independent gates
- WHEN authorized tests/build/strict OpenSpec/issue-required metadata/configured Hermes v16
- THEN seal snapshot argv/revision/output/status per gate. Prove required passes/isolation/integrity
#### Scenario: Incomplete or unsafe capture
- WHEN failed/interfering/omitted gates or unproved revision/isolation
- THEN deny bundle, keep failure, run eligible full gates serially

### Requirement: Verified checkbox-only gate inheritance
Task-child gate reuse SHALL prove full direct-parent passes+authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN full exact-parent passes, only eligible tasks.md ticks proved
- THEN child SHA: strict OpenSpec/issue-required metadata/task proof. Keep parent bundle/both SHAs. Claim only child gates run
#### Scenario: Any unproved edge
- WHEN child code/mode/other path/ineligible task edits, or missing/stale parent proof
- THEN no reuse; need full exact-child bundle

### Requirement: Measured test-suite performance
Workflow SHALL time comparable runners and keep behavior/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN full-suite profiling/tuning
- THEN keep comparable wall/CPU totals (both runs), 5 slowest suites. Require ≥50% wall/≥55% CPU cuts. 32 cores ≤26s wall/380 CPU-s, 4 local ≤58s wall/240 CPU-s (`taskset -c 0-3 npm test`). Observe 4-vCPU Actions CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN repetitive subprocess-test/tombstone/archive-assertion/literal-pin refactors
- THEN keep behavior/security/real CLI ± smoke/active+archive metadata/synthetic promotion/export budgets. Match aggregate script/skill V8 line/branch/function coverage, ≥90% review-preflight.mjs lines. Pass parallel/serial/contention/local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery/independent review Git read cache/batching
- THEN live env/root/topology/no-attribute/store checks first. Cache only immutable full-OID objects/trees/ancestry/attribute-free diffs. Bar grafts/replace refs/alternates. Live status

### Requirement: Bounded driver commands
Delivery SHALL emit deterministic gate-capture/PR-watch/finish-preflight JSON.
#### Scenario: Observe a PR
- WHEN PR watch at HEAD
- THEN cap polls, report HEAD change/failure/completion/timeout. No publish/merge/retry
#### Scenario: Preflight and capture
- WHEN preflight/capture
- THEN prove identity/authority, report gaps, keep finish admission

### Requirement: Direct Driver and prospective policy
Separate Operator/Supervisor/Driver/independent Reviewer. New policy SHALL require verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN parent adopts direct work without exclusive workers
- THEN Driver owns bounded planning/code/tests/docs/tasks/Git. Need independent read-only review
#### Scenario: Earlier plan
- WHEN approval bound earlier parent
- THEN keep original policy/authority

### Requirement: Bounded mechanical companions
Allow only declared package-scoped mechanical edits. Root AGENTS.md SHALL list wiki-delivery-sync pins.
#### Scenario: Required companion
- WHEN scoped skill needs allowed version/inventory edit
- THEN preflight names assertion, checks old/new metadata
#### Scenario: Unauthorized drift
- WHEN unrelated or materially out of scope
- THEN stop for new authority

#### Scenario: Resolve declared pins
- WHEN looking up a package version through the root mechanical companion list
- THEN resolve the listed marketplace and canonical skill files without duplicating version numbers in contributor instructions

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets, finite packets/rounds (default 2 rounds). Keep tighter/earlier limits.
A control assessment SHALL be a distinct, separately signed, independent read-only form that inspects only existing evidence and launches zero execution review packets. Zero packets alone SHALL NOT qualify legacy or ordinary `assess` events. Recovery SHALL retain the full hold until verified settlement, then charge zero packet slots for controls.

#### Scenario: Tighter grant
- WHEN operator lowers limit
- THEN apply at launch/settlement
#### Scenario: Legacy frozen plan
- WHEN USD-frozen
- THEN replay pin without ledger conversion/reset

#### Scenario: Preserve headroom across phases
- **WHEN** eleven ordinary packets and nine distinct verified control assessments settle against twenty packets
- **THEN** nine packet slots remain across the transition to execution, subject to all other limits
- **AND** minutes, tokens and applicable USD still accrue once, with invocation capacity released at settlement

#### Scenario: Reject uncertain or conflicting settlement
- **WHEN** evidence is missing, reused, unverified, bound to another reservation or reports an execution packet for a control assessment
- **THEN** reject settlement and retain the hold without new authority

#### Scenario: Guard recovery custody
- **WHEN** a control request has a tampered Ed25519 signature, reused nonce, stale or revoked grant, conflicting assessor or attempted increase
- **THEN** refuse it without changing balances or granting access

#### Scenario: Limit control authority
- **WHEN** a signed control assessment settles with verified zero execution packets
- **THEN** preserve all other charges, cycle limits and history and grant no execution or budget increase

#### Scenario: Preserve prior charges and the hard cap
- **WHEN** legacy assessments report positive packets or ordinary reviews consume the remaining packet allowance
- **THEN** replay every such charge once and block the next packet at the ceiling even after signed cycle extensions

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL reject unapproved ignored inputs and cap plan files/bytes.
#### Scenario: Ignored dependency override
- WHEN unapproved ignored override (e.g. node_modules)
- THEN refuse verification
#### Scenario: Approved generated output
- WHEN safe-path checks pass
- THEN allow only approved generated output
#### Scenario: Oversized contributor inventory
- WHEN overflow/bounded read fails
- THEN refuse, no partial data
#### Scenario: Inventory within bounds
- WHEN full inventory fits
- THEN keep identity/coverage

### Requirement: OpenSpec delivery package headroom
All skill packages SHALL warn from 46 files and fail above 150. Root and packaged scripts SHALL warn from 50,000 bytes or above 900 physical lines and fail for size only above 120,000 bytes. Current and projected specs SHALL warn from 45,000 bytes and fail above 100,000 bytes.
The packaged `delivery-status.mjs` preflight SHALL carry the same package and script ceilings locally, verified against `scripts/limits.json`.

#### Scenario: Verify the refactored distribution
- WHEN the repository candidate gate checks a Delivery package with at most 150 files and all byte limits satisfied
- THEN it SHALL report zero inventory or byte failures and issue an advisory inventory warning from 46 files onward. Byte warnings still apply. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths

#### Scenario: A limit blocks clear design
- WHEN a byte or file-count cap would force unclear prose or identifiers, missing invariants, ad hoc indentation or unrelated logic in one file
- THEN contributors SHALL preserve quality by splitting along domain boundaries, extracting helpers or revising the cap mechanism

#### Scenario: Phase 2 inventory migration
- WHEN packaged feasibility measures Delivery and Autonomous Implementation Review after migration
- THEN it SHALL accept up to 150 files each and reject overflow without depending on repository files

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. Any `--repo` SHALL name a Git worktree root. Archive defaults CWD, hints missing-dep bootstrap pre-mutation.
#### Scenario: Discover local CLI usage
- WHEN --help
- THEN stdout usage, zero exit pre-deps/inspection/writes
#### Scenario: Candidate default
- WHEN no --repo
- THEN audit script checkout from any CWD
#### Scenario: Invalid repository
- WHEN --repo fails worktree root check
- THEN fail closed, no writes/fallback

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and include package, byte-size and script physical-line warnings in `headroomAlerts`. Scripts above 900 physical lines trigger a `byte_caps` warning. Measure each delta's projected archive output in UTF-8 bytes. Combine only deltas whose individual projections pass.

The gate SHALL reject CI publish pin drift, test-shard coverage drift and guide test-path drift. Linked-worktree Drivers SHALL run the targeted gates in the applicable `AGENTS.md` files.

#### Scenario: Headroom targets met
- **WHEN** there are no package, byte-size, script physical-line (>900 lines), or other headroom warnings
- **THEN** the candidate report contains an empty `headroomAlerts` array, `status: "passed"` for `packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, and `recursive_cleanup_retries`, `packages[].details` (`files`, `skillBytes`, `skillMdLines`), and `byte_caps[].details` (`bytes`, `chainBytes`, `siblings`).

#### Scenario: Script physical-line advisory below byte warning
- **WHEN** an otherwise valid root or packaged script reaches 901 physical lines and remains below 50,000 bytes
- **THEN** `check-candidate.mjs` SHALL pass and emit the advisory line-count warning with `check: "byte_caps"` in both `warnings` and `headroomAlerts`.
- **AND** at 900 physical lines and fewer than 50,000 bytes, the same script triggers neither a line-count nor a byte-size warning.

#### Scenario: Check projected spec size
- **WHEN** the gate evaluates an individual or combined projection
- **THEN** it warns from 45,000 through 100,000 bytes and fails above 100,000 bytes.

#### Scenario: Detect pre-push drift
- **WHEN** a projection exceeds the byte ceiling, a CI publish pin changes unexpectedly, the test matrix loses coverage or a root or top-level guide references a missing test
- **THEN** the gate fails and identifies the affected spec, workflow, matrix or guide path.

#### Scenario: Resolve guide-relative test links
- **WHEN** a guide references a test through `./` or `../`
- **THEN** the gate resolves the path relative to the guide's directory.

#### Scenario: Read matrix assertions from JavaScript
- **WHEN** matrix tests contain comments or quoted strings
- **THEN** the gate preserves token boundaries and checks static assertions against the CI matrix.

#### Scenario: Shared repository limits
- WHEN checking a candidate, projecting an archive or preparing review
- THEN repository tools SHALL use `scripts/limits.json` and apply the common skill byte budget without exact-size exceptions

#### Scenario: Inherited instructions and entry points
- WHEN candidate and review inspect nested instructions and packaged skills
- **THEN** candidate and review reports SHALL show cumulative `AGENTS.md` chain bytes and the physical line count of each `SKILL.md` file.
- **AND** the candidate gate SHALL warn from 24,576 cumulative `AGENTS.md` bytes and fail above 32,768 cumulative bytes.
- **AND** for each `SKILL.md`, the gate SHALL warn at 500 physical lines and fail above 500 physical lines. The `SKILL.md` UTF-8 byte check SHALL warn from 20,400 bytes and fail above 24,000 bytes.
- **AND** the gate SHALL reject any sibling `CLAUDE.md` or `GEMINI.md` above 512 bytes.

#### Scenario: Exercise modularity thresholds
- **WHEN** Supervisor grows to 51 files, Wiki to 61 and a 901-line script reaches 120,000 bytes
- **THEN** report advisory pressure with paths, measurements and units, recommend splitting by domain and inspect the whole script for security and scope violations
- **AND** reject 151 files or 120,001 bytes even if no other check fails

#### Scenario: Preserve platform limits
- **WHEN** README reaches 16,000 bytes or 300 lines or a Claude description reaches 200 characters
- **THEN** accept equality and reject one additional unit in the corresponding gate (`doc_test_paths` rejects `README.md` above 16,000 UTF-8 bytes or 300 physical lines while `byte_caps` warns from 15,200 bytes; `tests/documentation.test.mjs` also verifies `README.md` bounds; `tests/claude-packaging.test.mjs` rejects Claude descriptions above 200 characters)
- **AND** when `README.md` and Claude descriptions remain below their warning thresholds, passing `byte_caps`, `doc_test_paths`, `tests/documentation.test.mjs`, and `tests/claude-packaging.test.mjs` results establish below-threshold compliance without requiring raw counts in `headroomAlerts`.

#### Scenario: Combined archive size
- **WHEN** individually passing deltas together project to 100,001 UTF-8 bytes for one capability
- **THEN** fail the combined projection and identify the capability. At 45,000 through 100,000 bytes advise a capability split without failing for size.

### Requirement: Milestone-only skill suggestions
Wiki, wireframe, delivery, next, independent review and Supervisor skills SHALL document immediate handoffs and share an onboarding stage map. Hints SHALL never trigger invocation or imply Git, GitHub, spend or dispatch authority.

#### Scenario: Completed milestone
- WHEN a stage completes
- THEN at most one advisory line names one or two relevant skills and why each applies

#### Scenario: Incidental activity
- WHEN answering questions, reading code or debugging
- THEN no handoff is suggested
