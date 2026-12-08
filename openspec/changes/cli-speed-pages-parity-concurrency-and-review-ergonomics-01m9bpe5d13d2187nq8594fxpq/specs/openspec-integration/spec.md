## MODIFIED Requirements

### Requirement: Explicit workflow authority
Package SHALL honor adopted scope. Install grants no authority. Forbid parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- **WHEN** legacy skills/records
- **THEN** retain
- **WHEN** planning-only
- **THEN** isolate scaffolds per plan-commit policy. Separate execute/task/publish/integrate grants
#### Scenario: Router chaining
- **WHEN** route/opt-in Lifecycle Actions advise/run
- **THEN** no Git/GitHub/ticket/spend/publish grant. Retain ULIDs, charter-v1 review, frozen approval, Driver task/Git writes, separate `/openspec-delivery finish` for archive. Name missing skills, block dependents

### Requirement: Immutable review identity
Approval SHALL bind the committed Task-Guided plan or immutable Goal-First contract. Review SHALL bind exact candidate.
#### Scenario: Changed task definition
- **WHEN** approved Task-Guided task/gate changes
- **THEN** invalidate digest except checkbox progress
#### Scenario: Changed candidate
- **WHEN** reviewed SHA changes
- **THEN** reject stale review. For finish reuse prove lineage, successor gates & authority. Report SHAs/proof
#### Scenario: Changed Goal Contract
- **WHEN** outcome/scope/invariant/exclusion/gate/grant changes
- **THEN** revoke approval

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery operations. Existing bundles SHALL add no prerequisites, selections, activation or second-phase skills.
#### Scenario: Complete package inventory
- **WHEN** building
- **THEN** complete canonical-version ZIPs/endpoint packages. Byte-identical OpenSpec ZIP: openspec-delivery/openspec-next/git-commit-message/capability-wireframes. Autonomous-orchestration: autonomous-implementation-review only. Delivery-operations exclusively: release-train-supervisor/wiki-delivery-sync. Sync marketplace/metadata/tests/docs on bumps

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL only document/review. No spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- **WHEN** offline/unauthorized
- **THEN** keep `github_issue: null` pending approval. No PRs/invented issues
#### Scenario: Overlapping specifications
- **WHEN** shared spec
- **THEN** explicit pre-merge reconciliation

### Requirement: Risk-focused documentation issue
Adopted, authorized proposals SHALL use the risk template and create/reuse one verified issue before approval. No ISO/IEC 27001 claims or issue writes on install/metadata migration.
#### Scenario: Issue content and approval
- **WHEN** documenting/approving
- **THEN** editable impact/authorization/request/blast radius/risk/authority. Omit tasks.md & prospective review/merge/closure. Bind approval to retained revisions

### Requirement: Change name is the identity
Paths/issues/PRs/evidence SHALL retain full change name and `change/<full-name>` through review.
#### Scenario: Proposal or resume
- **WHEN** naming/resuming
- **THEN** mint `<slug>-<lowercase-ulid>` once pre-scaffold or reuse for worktree/branch/change/issue. Validate brief, check active/archive collisions, ask on ambiguity. No write grant
#### Scenario: Lookup and citation
- **WHEN** resolving/citing
- **THEN** report name/path/branch read-only. Reject bad input/repeated flags/discovery symlinks. Cite full name/optional role. Only verified archive lookup, no active/guessed links
#### Scenario: Second clone
- **WHEN** another clone edits capability
- **THEN** stop for reconciliation under any name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review and finding disposition. Finish reuse requires independent proof of task-child/PR-fix/reviewed rebase.
#### Scenario: Implementer reviews itself
- **WHEN** no independent reviewer
- **THEN** block merge/deletion
#### Scenario: Reviewed candidate rebase
- **WHEN** rebased HEAD
- **THEN** prove lineage, successor gates & authority. Report SHAs/proof or require exact-head review

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Validate delta paths independently without frontmatter. Digest identity/navigation in plan. Omit progress/approval/PR state.
#### Scenario: Identity and validation
- **WHEN** issue readback
- **THEN** proposal-only full URL, reapprove edits
- **WHEN** archive
- **THEN** keep change identity/capability-only specs, query vault archives directly
- **WHEN** duplicate keys/bad types/unknown fields/path conflicts/delta frontmatter
- **THEN** reject read-only, no repair/bypass

#### Scenario: Scenario list bullets
- **WHEN** unfenced scenario in current spec/active delta
- **THEN** reject alternate bullets, missing spaces, colons, unbulleted WHEN/THEN/AND
- **AND** skip archive

### Requirement: Short bounded delivery invocations
Adopters SHALL permit orchestrator setup/bootstrap/gates/task writes/previewed autonomous commits within approved local scopes and Operator limits.
#### Scenario: Next approved local group
- **WHEN** Task-Guided openspec-next verified
- **THEN** reconcile tasks/approval/dependencies/interruptions, advance one eligible pending group per policy. No inferred approval/remote writes/other changes
#### Scenario: Inspect or restricted execution
- **WHEN** inspect/no commits requested
- **THEN** read-only, keep dirty work, claim no clean candidate. Block ambiguity/missing approval/ownership conflicts
#### Scenario: Explicit terminal delivery
- **WHEN** adopted `/openspec-delivery finish <name>`
- **THEN** resume granted protected publication/integrated gates/factual receipt/archive/acceptance-bound issue closure/clean retirement. Skip merged work, gate new HEAD, exact-head review on failed lineage. No branch deletion/bypass/release/next change
#### Scenario: Next approved local goal
- **WHEN** verified local Goal-First grant
- **THEN** dedicated worktree within limits/budget, local gates, fresh independent review, commit preview. No task prompts

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview same-change create/reuse/lookup/reconcile/retire read-only. Authorized orchestrator acts and reads back.
#### Scenario: Automatic workspace preparation
- **WHEN** proved clean collision-free base
- **THEN** preview exact external-worktree argv. Prepare pre-parallel-scaffold per bootstrap docs
#### Scenario: Resume and retirement
- **WHEN** verified dedicated registration owns branch
- **THEN** reuse, keep dirty/interrupted work. Retire only clean exact HEAD with reachable closure & ignored-file checks. Prove absence/prior same-change custody. Preserve refs, no force

### Requirement: Context-aware next steps
Non-terminal Next-Step Footer SHALL derive one ready input or 2–4 choices from versioned status/evidence without policy text.
#### Scenario: Inspect a checkpoint
- **WHEN** inspect/stop
- **THEN** show change/mode/branch/HEAD/frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions/invariants/drift, gaps/next action. Inspect/init read-only. Separate paid probe/profile edit grants
#### Scenario: Resume in context
- **WHEN** boundary/context limit/wait needs rotation
- **THEN** standalone change/state/worktree/records starter. Retain predecessor pending successor HEAD/digest/ownership/pane/grant proof. Rotate after safe settlement & separate grant
#### Scenario: Blocked route
- **WHEN** missing package/binding or blocked phase
- **THEN** give predicate, safe choice, proof. No substitutes/launches/profile edits

### Requirement: Restricted Git child environment
Evidence/workspace helpers SHALL forward only documented inherited values and block even empty topology/command-config overrides before Git.
#### Scenario: Overrides and unrelated values
- **WHEN** forbidden override (incl. Windows aliases)
- **THEN** fail pre-Git, unread
- **WHEN** unrelated credential/execution inputs
- **THEN** neither read nor forward. Prove with credential-free getter/child fixtures
#### Scenario: Platform-specific names
- **WHEN** allowed name
- **THEN** fold Windows case, reject ambiguous aliases. Exact Linux/macOS case. Prove natively

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward set `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_CONFIG_NOSYSTEM` as trusted selectors. No override injection or sandbox claims.
#### Scenario: Fixture and default configuration
- **WHEN** selectors choose/disable fixture config
- **THEN** forward even empty, no fallback
- **WHEN** unset
- **THEN** keep unset. Trust executables, home/config paths, Git config

### Requirement: Preserved Git integrity controls
Keep fixed replace-object/optional-lock controls, neutral fsmonitor and topology/identity/ancestry/dirty-work checks. Refusal SHALL bar repair/discard/redirection.
#### Scenario: Conflicting controls or integrity failure
- **WHEN** inherited conflicts
- **THEN** enforce child `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0`, `LC_ALL=C`, neutral fsmonitor
- **WHEN** integrity check fails (incl. replace refs/grafts)
- **THEN** refuse, keep work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute, normalized and canonical, overlap-checked and free of C0/DEL and symlinks.
#### Scenario: Control-character equivalence
- **WHEN** all UTF-16 units/Unicode samples vs. original rule
- **THEN** same <32 or 127 rejection. Independent checks remain

### Requirement: Complete-package security acceptance
Seven complete packages SHALL pass unchanged trusted community scans/negative controls within authority. Forbid exclusions/suppression/bypass/prototype-only scans.
#### Scenario: Safe prototype but blocked distribution
- **WHEN** passing prototype, failing package
- **THEN** withhold acceptance, retain failures
#### Scenario: Clarified authorization wording
- **WHEN** scanner-flagged issue authority
- **THEN** adoption & bounded issue writes required. No other effects from install/planning
#### Scenario: Candidate acceptance evidence
- **WHEN** candidate presented
- **THEN** verify inventory/versions/docs/full scans/native Linux/macOS/Windows/independent exact-candidate review. Block native proof gaps/open findings/simulation/release substitutes

### Requirement: Bounded breaking-upgrade discovery
Planning SHALL allow bounded disposable local probes of declared breaking dependency/runtime/CLI assumptions pre-lock.
#### Scenario: Observe real behavior
- **WHEN** conflicting/missing evidence
- **THEN** isolate credential-free HOME/USERPROFILE/XDG_CONFIG_HOME/caches. No source/profile writes, execution acceptance or external authority

### Requirement: Structured preflight and delivery status
Preflight/policy/reconcile/status/verified handover SHALL emit deterministic JSON. Inspect preserves repo/profile/remote/workers. Paid/write checks need separate proof/grant.
#### Scenario: Read-only status
- **WHEN** --json inspection
- **THEN** verified change/mode/state/candidateSha/planDigest/activeAttemptId/stopPredicate/contextHint/recommendedNextAction & uncertainty. Never execute advice
#### Scenario: Startup and recovery
- **WHEN** read-only preflight/resume
- **THEN** pre-dispatch P1–P8/readiness/candidate/custody/attempt gaps. Verify integrated parent/package. Separate paid-probe grant
#### Scenario: Sealed handover
- **WHEN** handover/active attempt readback
- **THEN** check identity/seals, reject gaps/mismatches

### Requirement: External verification authority and data boundary
Exact target/exposure/cost/credits/count grants SHALL cover external/paid runs/retries/tunnels/automation except eligible bounded auto-review and verified standing $0 finish triggers.
#### Scenario: Tunnels and vendor defaults
- **WHEN** vendor tunnel/auto-test/retry requested
- **THEN** deny unapproved runs. Only authorized builds, close tunnels, exclude source/credentials/live data/account operations
#### Scenario: Publication and preview
- **WHEN** granted push/preview may trigger automation
- **THEN** precheck trigger grant/local UI gates/separate pre-merge preview pause approval

### Requirement: Exact candidate and bounded planning verification
Guards SHALL verify ignored inputs, clean disposable exact-SHA gates and safe custom identity at draft/freeze/review/readback/archive with shared finite plan file/entry/byte/depth/output caps.
#### Scenario: Candidate context contamination
- **WHEN** unapproved ignored input or evidence/checkout SHA mismatch
- **THEN** refuse pending clean isolated exact-candidate gates
#### Scenario: Inventory budget exceeded
- **WHEN** aggregate overflow/unsafe or incomplete read
- **THEN** no partial digest/planted fallback
#### Scenario: Intent-Driven artifact
- **WHEN** safe regular custom file (e.g. adr/0001-decisions.md)
- **THEN** bind equal draft/commit inventories, independent review, exact plan hashes & mode approval. Drift voids identity. Archive relative paths/bytes intact
#### Scenario: Excluded or unsafe inputs
- **WHEN** evidence/hidden paths/aliases/links/non-regular entries
- **THEN** exclude evidence/ & hidden paths except root .openspec.yaml from approval/exports. Refuse unsafe entries, retain rules/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL prove qualified pair/claim/settlement/handover before gates, candidate or continuation. Only orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- **WHEN** openspec-next resumes
- **THEN** resolve full change/workspace, relay limits, select eligible outcome/group by approval/authority/dependencies/budget/stops. No inspect launch
#### Scenario: Continue in native order
- **WHEN** settled handover matches, worker scope/invariants pass
- **THEN** gate approved work (incl. Goal-First), require accepted predecessors & fresh independent read-only exact-candidate acceptance
#### Scenario: Evidence or authority is missing
- **WHEN** custody/handover/review/gates unproved or restricted
- **THEN** keep candidate/attempt, state stop, block dependents. Settlement grants no review/acceptance/wider authority/inline substitutes/publish
#### Scenario: Exact candidate receives an in-scope finding
- **WHEN** proved routine defect within grant
- **THEN** fix within cumulative group budget/tighter caps. Gate & independently review exact successor. Stop on record gaps/exhaustion/material drift/containment failure. Never invent acceptance
#### Scenario: Advertise a runtime only after qualification
- **WHEN** publishing roles/routes
- **THEN** list tested client/version/route/role & shipped package/version. Mark unqualified routes unsupported. Prove bounded, supervised independent live qualification & local passes/refusals

### Requirement: Native task completion admission
Adopting finish SHALL recheck exact parent's sealed zero-waiver result and the sole allowed task edit before admission. Keep review/gate SHAs separate.
#### Scenario: Accepted checkbox transition
- **WHEN** orchestrator ticks only accepted unchecked native tasks after parent gates/admission
- **THEN** sole tasks.md diff, mode/other bytes/digests unchanged. Require completed tasks, promoted specs, clean disposable exact-head gates/readback & separate child-SHA finish grant. Log reviewed parent/accepted child/task IDs
#### Scenario: Unproved checkbox claim
- **WHEN** waiver/task ID or other admission proof fails
- **THEN** deny reuse, require normal exact-candidate review/gates

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL verify integrated mode/phase/ceilings and external host pin in durable accounting. Allow automatic/separate grants. New budgets use tokens or explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- **WHEN** verified parent selects budgets
- **THEN** finite review/packet/applicable token caps or tighter grants in one durable per-change ledger across runs
#### Scenario: Concurrent or resumed automatic use
- **WHEN** eligible auto-launch
- **THEN** verify identity/phase/host hash/scope. Serialize pre-contact accounting, block replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- **WHEN** unproved/exceeded phase/pin/bound/accounting
- **THEN** refuse except eligible cap increases via matching signed extensions within integrated ceiling
#### Scenario: Single-run authority
- **WHEN** admission/retry/inherited single-run policy applies
- **THEN** exact separate budget/exposure grant. No execution/approval/finish/profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness SHALL check exact candidate in standalone detached clone before final review/PR push. Seal `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- **WHEN** harness needed
- **THEN** host verifies seal/schema/ID/SHA/verdict & clone cwd/target. Require pre-review/pre-push passes, rerun if SHA changes
#### Scenario: Reject a linked or mismatched checkout
- **WHEN** linked/attached/dirty clone, source alias or SHA mismatch
- **THEN** block launch, reject unclean/wrong-identity results
#### Scenario: Harness disabled
- **WHEN** disabled
- **THEN** apply existing independent review/protected finish rules
#### Scenario: Configured check needs separate authority
- **WHEN** data exposure/cost/automation trigger
- **THEN** require separate prelaunch grant & independent review
#### Scenario: Repository-local harness example
- **WHEN** harness/standing $0 triggers illustrated
- **THEN** show local Aikido/aikido_deep_review, detached clone/result contracts & linked-worktree `git ls-files` failure. No portable adapters/deps

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority/checkpoints/external settings/native schemas/protected closure.
#### Scenario: Current role and schema setup
- **WHEN** configuring roles/optional native schema
- **THEN** guide effective settings/routes/limits, fixture/live proof/decisions. Keep frozen native identity/evidence checks
#### Scenario: Review and closeout text
- **WHEN** finish guidance
- **THEN** show exact-candidate harness setup/evidence & Aikido/trigger examples. Explicit issue closure after accepted integration/verified archive. No PR auto-close

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Keep non-review tuples/version policy. Bind Direct-CLI client/model/optional effort/timeout/concurrency/accounting trust.
#### Scenario: Resolve a supported explicit binding
- **WHEN** enabled role/supported values
- **THEN** bind approved CLI/OpenSpec opener deterministically, verify readback. Non-AI harnesses use own settings
#### Scenario: Reject missing or unsupported role settings
- **WHEN** missing/ambiguous/overridden/unsupported required setting
- **THEN** block dispatch, name predicate, deny global/adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL keep applicable audited floors, optional inclusive ceilings, exact pins and explicit comparison opt-outs.
#### Scenario: Compare observed versions
- **WHEN** comparison enabled
- **THEN** match version/range, keep identity/qualification checks
#### Scenario: Audit an explicit opt-out
- **WHEN** explicit opt-out
- **THEN** record version/audit state. Block identity/settings/boundary failures

### Requirement: Moderated external host discovery and setup
Desktop discovery SHALL be fast, read-only and redacted. Preview external paths/exact bytes/raw SHA-256. Match confirmation before writes.
#### Scenario: Discover installed or unavailable tools
- **WHEN** discovering clients/OpenSpec
- **THEN** report paths/versions/options/missing/unknown
#### Scenario: Dry-run approved role choices before writing
- **WHEN** reviewer client/model/optional effort/timeout/packet concurrency chosen
- **THEN** preview minimal host & requested role/opener files. Ordinary auth needs no relay/tier/home clone
#### Scenario: Refuse conflicting or changed destinations
- **WHEN** stale confirmation or repo/live profile/unsafe/unapproved path
- **THEN** preserve files/profiles/credentials. No writes/inference/install
#### Scenario: Report the observed Grok version
- **WHEN** trusted installed Grok emits known version
- **THEN** report it, support legacy Implementer identity
#### Scenario: Stage an explicit alternative reviewer
- **WHEN** supported reviewer chosen
- **THEN** verify client/settings, report blockers without fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL keep behavior/security assertions, fixture isolation and explicit HOME. Test original-supervisor settlement and one handover after launcher death.
#### Scenario: Recovery under repeated execution
- **WHEN** isolating launch/termination/recovery/replay tests
- **THEN** distinguish live/exited launchers, original supervisor seals one late handover. Replay without ESRCH or false success
#### Scenario: Isolated performance comparison
- **WHEN** isolating seven parallel slow suites
- **THEN** keep assertions, aggregate failures, run required tests once. Compare ~8–12 s on documented same-class runner. If isolation varies, keep serial, log blocker

### Requirement: Operator-signed review cap extension
Host-retained Operator-signed grants SHALL bind exact plan/change/ledger. Raise eligible caps prospectively within original ceilings/scope. Keep pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- **WHEN** host verifies signature/grant ID/window/plan digest/change/execution grant/ledger ID/cap eligibility
- **THEN** record once, apply prospectively within ceilings. Retain accounting/uncertainty/restrictions/exact-candidate proof
#### Scenario: Refuse invalid or competing extensions
- **WHEN** invalid/stale/replayed/ambiguous/excessive authority/identity/ledger/caps
- **THEN** deny increase, serialize claims, stop without budget. Require retry authority

### Requirement: Direct contained review launch guidance
Examples SHALL show standalone Node launch, exact bindings and held authority.
#### Scenario: Review invocation in Codex
- **WHEN** candidate/approach guide
- **THEN** use `node …/review-candidate.mjs`, verify host permissions. Separate offline prep/live admission/replay/readback

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, and keep pins.
#### Scenario: Verify the exact build and documentation inventory
- **WHEN** exact candidate
- **THEN** verify exports/shared bytes/versions/links/runnable examples. Sync README/root+skill contracts/Claude+OpenSpec install/workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Spec ≤63,488 UTF-8 B. Keep archives & essential documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- **WHEN** original reviewer pinned for planning/execution/finish
- **THEN** keep exact policy/pins/captures/zero-waiver/authority. Defaults require adoption. Migration blocks admission/finish: verify/keep minimal exact field & document use. Reject mixed/unknown replay schemas

### Requirement: Intent-first operator prompting guidance
Tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- **WHEN** local proposal/delivery
- **THEN** 3–4 turns through protected finish: stops, separate approval/grants, `draft only`, `no commits`, `group 1`, `keep the worktree`, task-guided, explicit & policy/SHA checks without paste/lookup
#### Scenario: Briefs
- **WHEN** drafting
- **THEN** show fail-closed goal fallback/invariants/adaptable assumptions/essential mechanisms. Separate plan/run acceptance & eligibility/stops vs budgeted recovery. Read-only pin check pre-proposal
#### Scenario: Exceptions
- **WHEN** failure/handoff
- **THEN** Never Auto-Approves: exact approval, scope/safeguards, spend/external grants, protected publication, post-release profiles. Show bounded fixes, evidenced escalation/resume, rotation at settlement/~60% context, reload after granted sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link tutorial's portable Codex CLI launch and approval troubleshooting.
#### Scenario: Scoped launch
- **WHEN** launching Codex
- **THEN** show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, /status for writable roots. Separate sandbox/delivery authority. Prefer apply_patch/direct review-candidate.mjs. Explain heredoc/redirect/compound prefix mismatches. For workspace-write network errors use approved `gh auth status` before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL seal exact-SHA results/provenance of all concurrent isolated gates.
#### Scenario: Capture independent gates
- **WHEN** authorized tests/build/strict OpenSpec/issue-required metadata/configured Hermes v16
- **THEN** seal snapshot argv/revision/output/status. Prove passes, isolation/integrity
#### Scenario: Incomplete or unsafe capture
- **WHEN** gates fail/interfere/omitted or proof lacks revision/isolation
- **THEN** reject bundle, keep failure, rerun eligible full gates sequentially

### Requirement: Verified checkbox-only gate inheritance
Task-child gate reuse SHALL verify direct parent full passes and authorized checkbox-only completion.
#### Scenario: Proven task-only child
- **WHEN** eligible tasks.md ticks only, full exact-parent gates pass
- **THEN** strict OpenSpec, issue-required metadata & child-SHA task proof. Keep parent bundle/both SHAs. Claim only executed child gates
#### Scenario: Any unproved edge
- **WHEN** child changes code/mode/other paths/ineligible tasks or missing/stale parent proof
- **THEN** deny reuse, require full exact-child bundle

### Requirement: Measured test-suite performance
Workflow SHALL time comparable runners and retain behavior/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- **WHEN** full-suite profiling/optimization
- **THEN** keep comparable baseline/candidate wall/CPU totals & five slowest suites. Require ≥50% wall/≥55% CPU cuts, ≤26 s/380 CPU-s (32 cores), ≤58 s/240 CPU-s (four local cores, `taskset -c 0-3 npm test`). Observe 4-vCPU Actions CI at finish
#### Scenario: Equivalent coverage and hygiene
- **WHEN** refactoring repetitive subprocess tests/tombstones/archive assertions/literal pins
- **THEN** keep behavior/security, real CLI ± smoke, active/archive metadata, synthetic promotion, export budgets. Match aggregate script/skill V8 line/branch/function coverage, ≥90% lines for review-preflight.mjs. Pass parallel/serial/contention/local-update cleanup
#### Scenario: Immutable Git read optimization
- **WHEN** delivery or independent review caches/batches Git reads
- **THEN** cache only immutable full-OID objects/trees/ancestry/attribute-free diffs after live env/root/topology/no-attribute/store checks. Reject grafts/replace refs/alternates. Keep status live

### Requirement: Bounded mechanical companions
Only declared package-scoped mechanical edits are allowed. Root AGENTS.md SHALL list wiki-delivery-sync pins.
#### Scenario: Required companion
- **WHEN** allowed version/inventory edit needed
- **THEN** name assertion, verify old/new metadata in preflight
#### Scenario: Unauthorized drift
- **WHEN** unrelated/materially out-of-scope edit
- **THEN** stop for authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packets/rounds (default two rounds). Retain tighter/earlier limits.
#### Scenario: Tighter grant
- **WHEN** operator lowers limit
- **THEN** apply at launch/settlement
#### Scenario: Legacy frozen plan
- **WHEN** frozen under USD
- **THEN** replay pin without ledger conversion/reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL reject unapproved ignored inputs and cap plan files/bytes.
#### Scenario: Ignored dependency override
- **WHEN** unapproved ignored override (e.g. node_modules)
- **THEN** refuse verification
#### Scenario: Approved generated output
- **WHEN** safe generated output
- **THEN** allow only approved output
#### Scenario: Oversized contributor inventory
- **WHEN** overflow/failed bounded read
- **THEN** refuse without partial data
#### Scenario: Inventory within bounds
- **WHEN** complete inventory fits
- **THEN** keep identity/coverage

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤44 files with scripts ≤42,000 B. Wiki delivery and integration specs SHALL stay ≤36,000 B and ≤34,500 B, respectively.
#### Scenario: Verify the refactored distribution
- **WHEN** candidate/affected gates
- **THEN** zero inventory/byte alerts. Keep entrypoints/exports/exit codes/fields/fail-closed checks. Import scripts without CLI execution. Direct guards resolve linked paths

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. When supplied, `--repo` SHALL name a Git worktree root. Archive defaults to CWD and hints how to bootstrap missing dependencies before mutation.
#### Scenario: Discover local CLI usage
- **WHEN** --help
- **THEN** stdout usage, exit zero pre-dependencies/inspection/writes
#### Scenario: Candidate default
- **WHEN** no --repo
- **THEN** audit script checkout regardless of CWD
#### Scenario: Invalid repository
- **WHEN** bad --repo worktree root
- **THEN** fail without writes/fallback

### Requirement: Candidate headroom reporting
Candidate JSON SHALL keep `warnings` and package/size `headroomAlerts`. Project UTF-8 archive bytes per delta. Combine only passing projections. Warn at 38,250 B, fail above 45,000 B. Reject CI publish pin/shard coverage/guide test-path drift. Scoped linked-worktree Drivers SHALL run `AGENTS.md` targeted gates.
#### Scenario: Headroom targets met
- **WHEN** no package/size warnings
- **THEN** empty headroomAlerts

#### Scenario: Detect pre-push drift
- **WHEN** projection bound, matrix drift or missing root/top-level doc test path
- **THEN** report spec/matrix/guide path

#### Scenario: Resolve guide-relative test links
- **WHEN** guide test link uses .//../
- **THEN** resolve from guide dir

#### Scenario: Read matrix assertions from JavaScript
- **WHEN** matrix tests include comments/quotes
- **THEN** preserve tokens, compare static assertions to CI
