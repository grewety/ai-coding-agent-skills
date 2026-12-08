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
Package SHALL honor adopted scope. Install grants no authority. Forbid parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills/records exist
- THEN keep them
- WHEN authorized only to plan
- THEN isolate scaffolding, apply plan-commit policy; require separate executor/task/publish/integration grants
#### Scenario: Router chaining
- WHEN routing or opt-in Lifecycle Actions suggest/run steps
- THEN grant no Git/GitHub/ticket/spend/publish rights. Require ULIDs, charter-v1 review, frozen approval, Driver-only task/Git writes and separate `/openspec-delivery finish` to archive. Name missing skills and block dependents

### Requirement: Immutable review identity
Approval SHALL bind the committed Task-Guided plan or immutable Goal-First contract. Review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN approved Task-Guided task/gate changes
- THEN reject old digest. Only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN reject stale review. Finish reuse requires proven task-child/PR-fix/reviewed rebase, successor gates and authority. Report SHAs/proof
#### Scenario: Changed Goal Contract
- WHEN approved outcome/scope/invariant/exclusion/gate/grant changes
- THEN revoke approval

### Requirement: Truthful integrated evidence
Post-merge receipts SHALL prove exact-revision passes, candidate ancestry and conservative freshness.
#### Scenario: Independent clone
- WHEN another clone has required objects
- THEN validate without shared Git common dir
#### Scenario: Failed or stale verification
- WHEN gates fail or later product edits lack proof
- THEN reject receipt without repair/discard

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery operations. Existing bundles SHALL add no prerequisites, selections, activation or second-phase skills.
#### Scenario: Complete package inventory
- WHEN built
- THEN ship complete canonical-version ZIPs and endpoint packages. Byte-identical OpenSpec ZIP selection: openspec-delivery, openspec-next, git-commit-message, capability-wireframes. Autonomous-orchestration: autonomous-implementation-review only. Delivery-operations: release-train-supervisor and wiki-delivery-sync, exclusive to that bundle. Sync marketplace/metadata/tests/docs on bumps

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL only document/review. No spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN issue authority or connectivity is missing
- THEN retain `github_issue: null` pending approval. Forbid PRs and invented issues
#### Scenario: Overlapping specifications
- WHEN active changes share a spec
- THEN reconcile explicitly pre-merge

### Requirement: Risk-focused documentation issue
Adopted, authorized proposals SHALL use the risk template and create/reuse one verified issue before approval. No ISO/IEC 27001 claims or issue writes on install/metadata migration.
#### Scenario: Issue content and approval
- WHEN documenting or approving
- THEN record impact/authorization/request/blast radius/risk/authority. Omit `tasks.md` and prospective review/merge/closure. Keep issue editable. Bind approval to retained revisions

### Requirement: Change name is the identity
Paths/issues/PRs/evidence SHALL retain full change name and `change/<full-name>` through review.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN mint `<slug>-<lowercase-ulid>` once pre-scaffold or reuse for worktree/branch/change/issue. Check brief format and active/archive collisions. Ask on ambiguity. Naming grants no writes
#### Scenario: Lookup and citation
- WHEN resolving/citing
- THEN report name/path/branch read-only. Refuse bad input/repeated flags/discovery symlinks. Cite full name/optional role. Claim only actual archive lookups. Omit active/guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits the capability
- THEN stop for reconciliation under any name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review and finding disposition. Finish reuse requires independent proof of task-child/PR-fix/reviewed rebase.
#### Scenario: Implementer reviews itself
- WHEN only the implementer can review
- THEN block merge/branch deletion
#### Scenario: Reviewed candidate rebase
- WHEN assessing rebased HEAD
- THEN prove lineage, successor gates and authority. Report SHAs and proof. Failed proof requires exact-head review

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Validate delta paths independently without frontmatter. Digest identity/navigation in plan. Omit progress/approval/PR state.
#### Scenario: Identity and validation
- **WHEN** reading back issue
- **THEN** record full URL only in proposal. Reapprove subsequent edits
- **WHEN** archiving
- **THEN** preserve change identity and capability-only current specs. Query vault archives without a second tracker
- **WHEN** duplicate keys/bad types/unknown fields/path conflicts or delta frontmatter exist
- **THEN** fail read-only without repair/bypass

#### Scenario: Scenario list bullets
- **WHEN** checking current specs and active deltas
- **THEN** within scenario sections and outside fences, reject malformed WHEN, THEN or AND clauses, including alternate bullets, missing bullet spaces, colon suffixes and unbulleted keywords
- **AND** skip archived deltas for this check

### Requirement: Short bounded delivery invocations
Adopters SHALL permit orchestrator setup/bootstrap/gates/task writes/previewed autonomous commits within approved local scopes and Operator limits.
#### Scenario: Next approved local group
- WHEN `/openspec-next` verifies Task-Guided context
- THEN reconcile tasks/approval/dependencies/interruptions. Advance one eligible unfinished group under inherited policy. Infer no approval. No remote writes or other changes
#### Scenario: Inspect or restricted execution
- WHEN asked to inspect or avoid commits
- THEN inspect read-only, keep uncommitted work and claim no clean candidate. Block ambiguity, missing approval and ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN invoked via adopted `/openspec-delivery finish <name>`
- THEN within grant resume protected publication, integrated gates, factual receipt/archive, acceptance-bound issue closure and clean retirement. Skip merged work. Gate new HEAD. On failed lineage require exact-head review. Forbid branch deletion/bypass/release/next change
#### Scenario: Next approved local goal
- WHEN local Goal-First grant is verified
- THEN use dedicated worktree within limits/budget. Run local gates and fresh independent review. Preview commit. Skip task prompts

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview same-change create/reuse/lookup/reconcile/retire read-only. Authorized orchestrator acts and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup proves a clean collision-free base
- THEN preview exact external-worktree argv. Prepare before parallel scaffolding per bootstrap docs
#### Scenario: Resume and retirement
- WHEN verified dedicated registration owns branch
- THEN reuse and keep dirty/interrupted work. Retire only clean exact HEAD with reachable closure and ignored-file checks. Prove absence and prior same-change ownership. Preserve refs. No force

### Requirement: Context-aware next steps
Non-terminal Next-Step Footer SHALL derive one ready input or 2–4 choices from versioned status/evidence without policy text.
#### Scenario: Inspect a checkpoint
- WHEN inspecting or stopping
- THEN show change/mode/branch/HEAD/frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions/invariants/drift, gaps/next action. Inspect/init read-only. Separate paid probe/profile edit grants
#### Scenario: Resume in context
- WHEN boundary/context limit/wait requires rotation
- THEN give standalone change/state/worktree/records starter. Keep predecessor until successor proves HEAD/digest/ownership/pane/grant. Rotate only when safely settled under separate grant
#### Scenario: Blocked route
- WHEN package/binding is missing or phase blocked
- THEN show predicate, safe choice and proof. Forbid substitutes/launches/profile edits

### Requirement: Restricted Git child environment
Evidence/workspace helpers SHALL forward only documented inherited values and block even empty topology/command-config overrides before Git.
#### Scenario: Overrides and unrelated values
- WHEN refused override exists, even Windows case variants
- THEN fail before Git without reading its value or continuing silently
- WHEN unrelated variables inject credentials/execution
- THEN neither read nor forward. Prove with credential-free getter/child fixtures
#### Scenario: Platform-specific names
- WHEN matching allowed names
- THEN fold Windows case and refuse ambiguous aliases. Match exact Linux/macOS case. Require native proof

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward set `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM`, `GIT_CONFIG_NOSYSTEM` as trusted selectors. No override injection or sandbox claims.
#### Scenario: Fixture and default configuration
- WHEN selectors choose/disable fixture global/system config
- THEN pass even empty values. No fallback
- WHEN unset
- THEN leave unset. Trust executables, home/config paths and Git config

### Requirement: Preserved Git integrity controls
Keep fixed replace-object/optional-lock controls, neutral fsmonitor and topology/identity/ancestry/dirty-work checks. Refusal SHALL bar repair/discard/redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with Git controls
- THEN child Git gets `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0`, `LC_ALL=C` and neutralized fsmonitor
- WHEN replace-ref/graft/topology/identity/ancestry/dirty-work checks fail
- THEN refuse and keep work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute, normalized and canonical, overlap-checked and free of C0/DEL and symlinks.
#### Scenario: Control-character equivalence
- WHEN testing all UTF-16 units and Unicode samples against original rule
- THEN reject <32 or 127 equivalently. Keep independent checks

### Requirement: Complete-package security acceptance
Seven complete packages SHALL pass unchanged trusted community scans/negative controls within authority. Forbid exclusions/suppression/bypass/prototype-only scans.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes and complete package fails
- THEN withhold acceptance and retain failures
#### Scenario: Clarified authorization wording
- WHEN clarifying scanner-flagged issue authority
- THEN require adoption and bounded issue writes. Install or planning alone grants no other effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting candidate
- THEN verify inventory/versions/docs/full scans/native Linux/macOS/Windows proof and independent exact-candidate review. Block missing native proof/open findings. Refuse simulation/release substitutes

### Requirement: Bounded breaking-upgrade discovery
Planning SHALL allow bounded disposable local probes of declared breaking dependency/runtime/CLI assumptions pre-lock.
#### Scenario: Observe real behavior
- WHEN evidence conflicts or is missing
- THEN isolate credential-free HOME/USERPROFILE/XDG_CONFIG_HOME/caches. Forbid source/profile writes, execution acceptance and external authority

### Requirement: Structured preflight and delivery status
Preflight/policy/reconcile/status/verified handover SHALL emit deterministic JSON. Inspect preserves repo/profile/remote/workers. Paid/write checks need separate proof/grant.
#### Scenario: Read-only status
- WHEN inspecting with `--json`
- THEN report verified change/mode/state/candidateSha/planDigest/activeAttemptId/stopPredicate/contextHint/recommendedNextAction and uncertainty. Same proof, same output. Never execute advice
#### Scenario: Startup and recovery
- WHEN preflighting/resuming read-only
- THEN report pre-dispatch P1–P8/readiness and candidate/custody/attempt gaps. Verify integrated parent/package. Separate paid probe grant
#### Scenario: Sealed handover
- WHEN reading handover or active attempt proof
- THEN verify identity/seals. Reject gaps/mismatches

### Requirement: External verification authority and data boundary
Exact target/exposure/cost/credits/count grants SHALL cover external/paid runs/retries/tunnels/automation except eligible bounded auto-review and verified standing $0 finish triggers.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel/auto-test/retry
- THEN refuse unapproved runs, serve only authorized builds, close every tunnel and exclude source/credentials/live data/account operations
#### Scenario: Publication and preview
- WHEN granted push/preview can trigger automation
- THEN first verify trigger grant, required local UI gates and separate pre-merge preview pause approval

### Requirement: Exact candidate and bounded planning verification
Guards SHALL verify ignored inputs, clean disposable exact-SHA gates and safe custom identity at draft/freeze/review/readback/archive with shared finite plan file/entry/byte/depth/output caps.
#### Scenario: Candidate context contamination
- WHEN ignored inputs lack approval or checkout and evidence SHAs differ
- THEN reject pending clean isolated exact-candidate gates
#### Scenario: Inventory budget exceeded
- WHEN aggregate bounds or safe full reads fail
- THEN reject without partial digest or planted fallback
#### Scenario: Intent-Driven artifact
- WHEN safe regular custom file (e.g. `adr/0001-decisions.md`) is emitted
- THEN bind equal draft/commit inventories, independent review, exact plan hashes and mode approval. Drift voids identity. Archive relative paths/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN evidence, hidden paths, aliases, links or non-regular entries occur
- THEN exclude `evidence/` and hidden paths except root `.openspec.yaml` from approval/exports. Refuse unsafe entries and keep inventory rules/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL prove qualified pair/claim/settlement/handover before gates, candidate or continuation. Only orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN `openspec-next` resumes delegation
- THEN resolve full change/workspace. Relay limits. Select eligible outcome/group by approval/authority/dependencies/budget/stops. Inspect never launches
#### Scenario: Continue in native order
- WHEN settled handover matches and worker scope/invariants pass
- THEN gate, own task/Git writes, get fresh independent read-only exact-candidate acceptance; require accepted predecessors. Gate approved Goal-First likewise
#### Scenario: Evidence or authority is missing
- WHEN custody, handover, review or gates lack proof, or restrictions/grants block
- THEN retain candidate/attempt, name stop, block dependents. Settlement grants no review/acceptance, wider authority, inline substitutes or publication
#### Scenario: Exact candidate receives an in-scope finding
- WHEN evidence proves routine in-scope defect within grant
- THEN correct within cumulative group budget and tighter caps. Gate and independently review exact successor. Stop on missing records, exhausted budget, material drift or containment failure. Never invent acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN publishing roles/routes
- THEN list tested client versions/routes/roles and package versions currently shipped. Mark unqualified routes unsupported. Qualify live under bounded grant and independent supervision. Prove local passes/refusals

### Requirement: Native task completion admission
Adopting finish SHALL recheck exact parent's sealed zero-waiver result and the sole allowed task edit before admission. Keep review/gate SHAs separate.
#### Scenario: Accepted checkbox transition
- WHEN sole finish parent passes gates and zero-waiver admission and orchestrator ticks only accepted unchecked native tasks
- THEN verify sole `tasks.md` edit and kept mode/other bytes/digests. Require completed tasks, promoted specs, clean disposable exact-head gates/readback and separate child-SHA finish grant. Record reviewed parent, accepted child and task IDs. Keep review parent-bound
#### Scenario: Unproved checkbox claim
- WHEN parent/review/waiver/task ID/transition/mode/diff/digest/current spec/exact-head gate proof fails
- THEN refuse; require normal exact-candidate review/gates

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL verify integrated mode/phase/ceilings and external host pin in durable accounting. Allow automatic/separate grants. New budgets use tokens or explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified integrated parent selects budgets
- THEN enforce finite review/packet/applicable token caps or tighter grants in one durable ledger per change across runs
#### Scenario: Concurrent or resumed automatic use
- WHEN proposing eligible auto-launch
- THEN verify review identity/phase/host hash/scope. Serialize accounting before contact. Block replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN phase/pin/bound/accounting lacks proof or exceeds limits
- THEN refuse. Only matching signed extensions raise eligible caps within integrated ceiling
#### Scenario: Single-run authority
- WHEN admission/retry/inherited single-run policy applies
- THEN require exact separate budget/exposure authority. Review grants no execution/approval/finish/profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness SHALL check exact candidate in standalone detached clone before final review/PR push. Seal `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN required for final review/protected publication
- THEN bind cwd/target to clean standalone detached candidate clone. Host verifies seal/schema/ID/SHA/verdict. Require review/pre-push pass. Rerun on SHA change
#### Scenario: Reject a linked or mismatched checkout
- WHEN clone is linked/attached/dirty, aliases source or has wrong SHA
- THEN block launch. Reject results failing identity/cleanliness
#### Scenario: Harness disabled
- WHEN harness is disabled
- THEN apply existing independent review/protected finish rules
#### Scenario: Configured check needs separate authority
- WHEN harness exposes data/incurs cost/triggers automation
- THEN require separate prelaunch grant and independent review
#### Scenario: Repository-local harness example
- WHEN illustrating harness and standing $0 triggers
- THEN show local Aikido/`aikido_deep_review`, detached clone/result contracts and linked-worktree `git ls-files` failure. No Aikido adapters/deps in portable skills

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority/checkpoints/external settings/native schemas/protected closure.
#### Scenario: Current role and schema setup
- WHEN configuring role/optional native schema
- THEN sync effective settings, routes/limits, fixture/live proof and decisions in guides. Keep frozen native identity/evidence checks
#### Scenario: Review and closeout text
- WHEN following finish guidance
- THEN cover exact-candidate harness setup/evidence and Aikido/trigger examples. Explicitly close issue after accepted integration and verified archive. Forbid PR auto-close

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Keep non-review tuples/version policy. Bind Direct-CLI client/model/optional effort/timeout/concurrency/accounting trust.
#### Scenario: Resolve a supported explicit binding
- WHEN selecting enabled role/supported values
- THEN bind approved CLI/OpenSpec opener settings deterministically and verify readback. Non-AI harnesses use own settings only
#### Scenario: Reject missing or unsupported role settings
- WHEN required setting is absent/ambiguous/overridden/unsupported
- THEN block dispatch, name predicate and forbid global settings/adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL keep applicable audited floors, optional inclusive ceilings, exact pins and explicit comparison opt-outs.
#### Scenario: Compare observed versions
- WHEN comparison is enabled
- THEN accept matching version/range. Keep identity/qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN comparison is explicitly disabled
- THEN retain observed version/audit state. Identity/settings/boundary failures block

### Requirement: Moderated external host discovery and setup
Desktop discovery SHALL be fast, read-only and redacted. Preview external paths/exact bytes/raw SHA-256. Match confirmation before writes.
#### Scenario: Discover installed or unavailable tools
- WHEN discovering clients/OpenSpec
- THEN report paths/versions/options/missing tools/unknowns
#### Scenario: Dry-run approved role choices before writing
- WHEN selecting reviewer client/model/optional effort/timeout/packet concurrency
- THEN preview minimal host and requested role/opener files. Ordinary auth needs no relay/tier/home clone
#### Scenario: Refuse conflicting or changed destinations
- WHEN confirmation is stale or destination is repo/live profile/unsafe/unapproved
- THEN block writes, preserve files/profiles/credentials and infer/install nothing
#### Scenario: Report the observed Grok version
- WHEN trusted installed Grok emits known version
- THEN report it and support legacy Implementer identity
#### Scenario: Stage an explicit alternative reviewer
- WHEN selecting supported reviewer
- THEN verify client/settings and report blockers without fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL keep behavior/security assertions, fixture isolation and explicit HOME. Test original-supervisor settlement and one handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolating launch/termination/original-attempt recovery/replay tests
- THEN distinguish live/exited launchers. Original supervisor seals one late handover. Replay without `ESRCH` or false success
#### Scenario: Isolated performance comparison
- WHEN parallelizing seven slow suites with isolated fixtures
- THEN retain assertions, aggregate failures and run required tests once. Compare to ~8–12 s on documented same-class runner. On nondeterministic isolation keep serial and record blocker

### Requirement: Operator-signed review cap extension
Host-retained Operator-signed grants SHALL bind exact plan/change/ledger. Raise eligible caps prospectively within original ceilings/scope. Keep pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- WHEN host verifies signature/grant ID/window/frozen plan/digest/change/execution grant/ledger ID/eligible cap
- THEN record once and apply prospectively within ceilings. Keep accounting/uncertainty/restrictions/exact-candidate proof
#### Scenario: Refuse invalid or competing extensions
- WHEN authority/identity/ledger/caps are invalid, stale, replayed, ambiguous or excessive
- THEN refuse increase, serialize claims and stop if budget is unavailable. Require retry authority

### Requirement: Direct contained review launch guidance
Examples SHALL show standalone Node launch, exact bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN following candidate/approach launch guides
- THEN use `node …/review-candidate.mjs`. Verify host permissions. Separate offline prep/live admission/replay/readback

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, and keep pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN verifying exact candidate
- THEN check exports/shared bytes/versions/links/runnable examples. Sync README, root/skill contracts, Claude/OpenSpec install, workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Cap spec at 63,488 UTF-8 B. Preserve archives and indispensable documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins reviewer for planning/execution/finish
- THEN retain exact policy/pins/captures, zero-waiver checks and authority. Change defaults only under adopting parent. If migration breaks admission/finish, verify/keep minimal exact field and document applicability. Refuse mixed/unknown replay schemas

### Requirement: Intent-first operator prompting guidance
Tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN proposing or delivering locally
- THEN show 3–4 turns through protected finish with stops and separate approval/grant. Explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit` and agent policy/SHA checks without paste/lookup
#### Scenario: Briefs
- WHEN drafting briefs
- THEN show fail-closed goal fallback, invariants/adaptable assumptions and essential mechanisms. Separate plan/run acceptance and eligibility/stops vs budgeted recovery. Read-only pin check pre-proposal
#### Scenario: Exceptions
- WHEN handling failure/handoff
- THEN cover Never Auto-Approves for exact approval, scope/safeguards, spend/external grants, protected publication and post-release profiles. Show bounded fixes, evidenced escalation/resume, rotation at settlement/~60% context and reload after granted sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link tutorial's portable Codex CLI launch and approval troubleshooting.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"` and `/status` for writable roots. Separate sandbox approval/delivery authority. Prefer `apply_patch` and direct `review-candidate.mjs`. Explain heredoc/redirect/compound prefix mismatches. For workspace-write network errors, verify via approved `gh auth status` before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL seal exact-SHA results/provenance of all concurrent isolated gates.
#### Scenario: Capture independent gates
- WHEN authorized gates include tests, build, strict OpenSpec, issue-required metadata and configured Hermes v16
- THEN seal argv/revision/output/status per snapshot. Require mandatory passes and verify isolation/snapshot integrity
#### Scenario: Incomplete or unsafe capture
- WHEN gates fail, are omitted, interfere or lack revision/isolation proof
- THEN reject bundle, keep failure and run eligible full sequential gates

### Requirement: Verified checkbox-only gate inheritance
Task-child gate reuse SHALL verify direct parent full passes and authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN exact parent passed full gates and only eligible `tasks.md` ticks are proved
- THEN run strict OpenSpec, issue-required metadata and task proof at child SHA. Keep parent bundle/both SHAs. Claim executed child gates only
#### Scenario: Any unproved edge
- WHEN child edits code/mode/other files/ineligible tasks or parent proof is missing/stale
- THEN deny inheritance. Require full exact-child bundle

### Requirement: Measured test-suite performance
Workflow SHALL time comparable runners and retain behavior/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN profiling/optimizing the full suite
- THEN retain both comparable wall/CPU totals and five slowest suites. Require ≥50% wall/≥55% CPU reductions, ≤26 s wall/380 CPU-s at 32 cores and ≤58 s wall/240 CPU-s at four local cores (`taskset -c 0-3 npm test`). Observe 4-vCPU Actions CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN refactoring repetitive subprocess tests/tombstones/archive assertions/literal pins
- THEN preserve behavior/security, positive/negative CLI smoke on real CLI, active/archive metadata, synthetic promotion and export budgets. Match aggregate V8 line/branch/function coverage for scripts/skills and ≥90% lines for review-preflight.mjs. Pass parallel/serial, contention and local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery or independent review caches/batches Git reads
- THEN cache only immutable full-OID objects/trees/ancestry/attribute-free diffs after live env/root/topology/no-attribute/store checks. Reject grafts/replace refs/alternates. Keep status live

### Requirement: Bounded driver commands
Delivery SHALL offer deterministic JSON gate-capture, PR-watch and finish-preflight.
#### Scenario: Observe a PR
- WHEN watching a PR at HEAD
- THEN bound polls. Report HEAD change/failure/completion/timeout. No publish/merge/retry
#### Scenario: Preflight and capture
- WHEN running preflight/capture
- THEN prove identity/authority, report gaps and keep finish admission

### Requirement: Direct Driver and prospective policy
Separate Operator/Supervisor/Driver/independent Reviewer. New policy SHALL require verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN parent adopts direct work without exclusive workers
- THEN Driver owns bounded planning/code/tests/docs/tasks/Git. Require independent read-only review
#### Scenario: Earlier plan
- WHEN approval bound earlier parent
- THEN keep original policy/authority

### Requirement: Bounded mechanical companions
Only declared package-scoped mechanical edits are allowed. Root AGENTS.md SHALL list wiki-delivery-sync pins.
#### Scenario: Required companion
- WHEN scoped skill needs allowed version/inventory edit
- THEN preflight names assertion and verifies old/new metadata
#### Scenario: Unauthorized drift
- WHEN unrelated or materially out of scope
- THEN stop for new authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packets/rounds (default two rounds). Retain tighter/earlier limits.
#### Scenario: Tighter grant
- WHEN operator lowers a limit
- THEN apply at launch and settlement
#### Scenario: Legacy frozen plan
- WHEN frozen under USD policy
- THEN replay pinned policy without ledger conversion/reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL reject unapproved ignored inputs and cap plan files/bytes.
#### Scenario: Ignored dependency override
- WHEN ignored override (e.g. `node_modules`) lacks approval
- THEN refuse verification
#### Scenario: Approved generated output
- WHEN generated output passes safe-path checks
- THEN allow only approved output
#### Scenario: Oversized contributor inventory
- WHEN inventory overflows or bounded read fails
- THEN refuse without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory fits
- THEN preserve identity and coverage

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤44 files with scripts ≤42,000 B. Wiki delivery and integration specs SHALL stay ≤36,000 B and ≤34,500 B, respectively.
#### Scenario: Verify the refactored distribution
- WHEN running candidate and affected gates
- THEN require zero inventory/byte alerts. Keep entrypoints/exports/exit codes/fields/fail-closed checks. Import each script without CLI execution. Direct guards resolve linked paths

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. When supplied, `--repo` SHALL name a Git worktree root. Archive defaults to CWD and hints how to bootstrap missing dependencies before mutation.
#### Scenario: Discover local CLI usage
- WHEN passed `--help`
- THEN print usage to stdout and exit zero before dependency load, checkout inspection or writes
#### Scenario: Candidate default
- WHEN candidate runs without `--repo`
- THEN inspect the script's checkout regardless of CWD
#### Scenario: Invalid repository
- WHEN explicit `--repo` fails the worktree root check
- THEN fail closed without writes or fallback

### Requirement: Candidate headroom reporting
Candidate JSON SHALL keep `warnings` and package/size `headroomAlerts`. Project UTF-8 archive bytes per delta. Combine only passing projections. Warn at 38,250 B, fail above 45,000 B. Reject CI publish pin/shard coverage/guide test-path drift. Scoped linked-worktree Drivers SHALL run `AGENTS.md` targeted gates.
#### Scenario: Headroom targets met
- WHEN no package/size warnings
- THEN `headroomAlerts` is empty

#### Scenario: Detect pre-push drift
- WHEN projection hits a bound, CI matrix drifts or root/top-level docs name a missing test
- THEN report spec/matrix/guide path

#### Scenario: Resolve guide-relative test links
- WHEN guides link tests via `./` or `../`
- THEN resolve from that guide's directory

#### Scenario: Read matrix assertions from JavaScript
- WHEN matrix tests contain comments/quotes
- THEN preserve token boundaries and compare static assertions to CI
