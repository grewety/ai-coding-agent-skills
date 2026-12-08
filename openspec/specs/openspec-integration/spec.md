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
The package SHALL stay within adopted scope. Installation grants no authority. Forbid parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills/records exist
- THEN preserve them
- WHEN authorized for planning only
- THEN isolate scaffolding and apply plan-commit policy. Require separate grants for executor, tasks, publication and integration
#### Scenario: Router chaining
- WHEN router chaining or opt-in Lifecycle Actions suggest/auto-run steps
- THEN withhold Git/GitHub, ticket, spend and publication rights. Require ULIDs, charter-v1 review, frozen approval and Driver-only task/Git writes. Name missing skills and block dependents. Archive only via separate `/openspec-delivery finish`

### Requirement: Immutable review identity
Approval SHALL bind the committed Task-Guided plan or immutable Goal-First contract. Review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN approved Task-Guided task/gate changes
- THEN reject old digest. Only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN reject stale review. Finish reuse needs proved task-child, PR-fix or reviewed rebase, successor gates and authority. Report both SHAs and proof
#### Scenario: Changed Goal Contract
- WHEN approved outcome/scope/invariant/exclusion/gate/local grant changes
- THEN revoke approval

### Requirement: Truthful integrated evidence
Post-merge receipts SHALL prove exact-revision gate passes, candidate ancestry and conservative freshness.
#### Scenario: Independent clone
- WHEN another clone has needed objects
- THEN validate without shared Git common dir
#### Scenario: Failed or stale verification
- WHEN gates fail or later product edits lack proof
- THEN reject receipt without repair/discard

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery-operations. Existing bundles SHALL gain no prerequisites, selections, activation or second phase skill set.
#### Scenario: Complete package inventory
- WHEN built
- THEN ship complete canonical-version ZIP/endpoint packages. OpenSpec ZIP contains only byte-identical openspec-delivery, openspec-next, git-commit-message and capability-wireframes. Autonomous-orchestration ships only autonomous-implementation-review. Only delivery-operations ships release-train-supervisor and wiki-delivery-sync, its sole skills. Sync marketplace/metadata/tests/docs on bumps

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL serve documentation/review only, without spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN issue creation lacks authority/connectivity
- THEN keep `github_issue: null` pending approval. Forbid PRs and invented issues
#### Scenario: Overlapping specifications
- WHEN active changes share a spec
- THEN reconcile explicitly before merge

### Requirement: Risk-focused documentation issue
Adopted, authorized proposals SHALL use the risk template and bind one created/reused verified issue before approval. Forbid ISO/IEC 27001 claims. Install/metadata migration grant no issue writes.
#### Scenario: Issue content and approval
- WHEN documenting/approving proposals
- THEN record impact/authorization/request/blast radius/risk/authority. Omit `tasks.md` and prospective review/merge/closure. Keep issue editable and bind approval to retained revisions

### Requirement: Change name is the identity
Paths/issues/PRs/evidence SHALL use full change name. Keep names and `change/<full-name>` through review.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN mint `<slug>-<lowercase-ulid>` once before scaffolding or reuse it. Ask on ambiguity. Naming grants no writes. Validate brief-supplied format and active/archive uniqueness. Reuse full ID for worktree/branch/change/issue
#### Scenario: Lookup and citation
- WHEN resolving/citing
- THEN report name/path/branch read-only. Reject malformed inputs/repeated flags/discovery symlinks. Cite full name/optional role. Claim actual archive lookups only. Omit active/guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits the capability
- THEN stop for reconciliation under any name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review and finding disposition. Finish reuse requires independently verified task-child, PR-fix or reviewed rebase.
#### Scenario: Implementer reviews itself
- WHEN only implementer can review
- THEN block merge/branch deletion
#### Scenario: Reviewed candidate rebase
- WHEN assessing rebased HEAD
- THEN verify lineage, successor gates and authority. Report both SHAs and proof. Require exact-head review if proof fails

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Local validator independently enforces path-only delta identity without frontmatter. Hash identity/navigation in plan digest. Exclude progress/approval/PR state.
#### Scenario: Identity and validation
- WHEN reading back issue
- THEN record full URL only in proposal. Require reapproval for later edits
- WHEN archiving
- THEN preserve change identity and capability-only current specs. Query archive files in vault without a second tracker
- WHEN metadata has duplicate keys/bad types/unknown fields/path conflicts or delta frontmatter
- THEN fail read-only without repair/bypass

### Requirement: Short bounded delivery invocations
Adopters SHALL allow orchestrator setup/bootstrap/gates/task edits/previewed autonomous commits for eligible approved local goals/groups. Operator limits persist over defaults.
#### Scenario: Next approved local group
- WHEN `/openspec-next` has verified current Task-Guided context
- THEN reconcile tasks/approval/dependencies/interruptions. Advance one eligible unfinished group under inherited policy. No inferred approval, remote writes or other changes
#### Scenario: Inspect or restricted execution
- WHEN operator requests inspect/no commits
- THEN inspect read-only, preserve uncommitted work and claim no clean candidate. Block ambiguity, missing approval and ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN operator invokes adopted `/openspec-delivery finish <name>`
- THEN resume protected publication, integrated gates, factual receipt/archive, acceptance-bound issue closure and clean retirement within grant
- AND renew exact-head gates on change even with review lineage. If lineage fails, require exact-head review. Skip merged work. Forbid branch deletion/bypass/release/next change
#### Scenario: Next approved local goal
- WHEN verified change has a local Goal-First grant
- THEN run local gates and fresh independent review, preview authorized commit and omit mid-run task prompts. Stay in dedicated worktree within restrictions/budgets

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview create/reuse/lookup/reconcile/retire for the same change read-only. Authorized orchestrator acts and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup proves a clean, collision-free base
- THEN preview exact external-worktree argv read-only. Prepare before parallel scaffolding and follow bootstrap docs
#### Scenario: Resume and retirement
- WHEN verified dedicated registration owns branch
- THEN reuse and keep dirty/interrupted work. Retire only at clean exact HEAD with reachable closure and ignored-file checks. Verify absence and earlier same-change ownership. Keep refs. No force

### Requirement: Context-aware next steps
Non-terminal Next-Step Footer SHALL derive one ready input or 2–4 choices from versioned status/retained observations, omitting policy text.
#### Scenario: Inspect a checkpoint
- WHEN inspecting/stopping
- THEN show change/mode/branch/exact HEAD/frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions/invariants/drift, gaps and next action. Inspect/init read-only. Separately grant paid probes/profile edits
#### Scenario: Resume in context
- WHEN boundary, context limit or wait needs new session
- THEN supply standalone change/state/worktree/records starter. Keep predecessor until successor verifies exact HEAD/digest/ownership/pane/grant. Rotate only at safe checkpoint with separate grant and settlement proof
#### Scenario: Blocked route
- WHEN package/binding is missing/mismatched or phase blocks
- THEN report predicate, safe choice and proof. No substitutes, launches or profile edits

### Requirement: Restricted Git child environment
Before Git runs, evidence/workspace helpers SHALL forward only documented inherited values and reject even empty topology/command-config overrides.
#### Scenario: Overrides and unrelated values
- WHEN refused override exists, even Windows case variants
- THEN fail before Git without reading its value
- WHEN unrelated inherited values inject credentials/execution
- THEN read/forward neither. Prove with credential-free synthetic getters and child tests
#### Scenario: Platform-specific names
- WHEN matching allowed names
- THEN fold case and refuse ambiguous aliases on Windows. Match exact case on Linux/macOS. Require native proof

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward set `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM` and `GIT_CONFIG_NOSYSTEM` as trusted selectors. Keep absent selectors unset. No override injection or sandbox claim.
#### Scenario: Fixture and default configuration
- WHEN selectors choose/disable fixture global/system config
- THEN pass even empty values without host fallback
- WHEN unset
- THEN leave unset. Trust executable paths, home/config locations and Git config

### Requirement: Preserved Git integrity controls
Keep fixed replace-object/optional-lock controls, neutral fsmonitor and topology/identity/ancestry/dirty-work checks. Refusal SHALL grant no repair/discard/redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with Git controls
- THEN child Git gets `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0`, `LC_ALL=C` and neutralized fsmonitor
- WHEN replace-ref/graft/topology/identity/ancestry/dirty-work checks fail
- THEN refuse and preserve work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute, normalized and canonical. Refuse C0/DEL and symlinks. Check overlap.
#### Scenario: Control-character equivalence
- WHEN testing all UTF-16 units and sample Unicode against original rule
- THEN reject codes <32 or 127 equivalently. Keep independent checks

### Requirement: Complete-package security acceptance
Seven complete packages SHALL pass unchanged trusted community scans/negative controls. Forbid exclusions, suppression, bypass and prototype-only scans. Keep authority limits.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes but complete package is blocked
- THEN withhold acceptance and retain failures
#### Scenario: Clarified authorization wording
- WHEN clarifying scanner-flagged issue authority
- THEN require adoption and bounded issue writes. Install or planning alone grants no other effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting candidate
- THEN verify inventory, versions/docs, native Linux/macOS/Windows, complete scans and independent exact-candidate review. Block missing native proof and open findings. Simulations/release claims cannot substitute

### Requirement: Bounded breaking-upgrade discovery
Before lock, planning SHALL allow bounded local disposable probes of declared breaking dependency/runtime/CLI assumptions.
#### Scenario: Observe real behavior
- WHEN evidence conflicts or is missing
- THEN isolate credential-free HOME/USERPROFILE/XDG_CONFIG_HOME/caches. No source/profile writes, execution acceptance or external authority

### Requirement: Structured preflight and delivery status
Preflight/policy/reconcile/status/verified handover SHALL emit deterministic JSON. Inspect preserves repo/profile/remote/workers. Paid/write checks need separate authority and proof.
#### Scenario: Read-only status
- WHEN inspecting with `--json`
- THEN report verified change/mode/state/candidateSha/planDigest/activeAttemptId/stopPredicate/contextHint/recommendedNextAction. Flag uncertainty. Same evidence yields same output. Never run advice
#### Scenario: Startup and recovery
- WHEN preflighting/resuming read-only
- THEN report P1–P8/readiness before dispatch, verify integrated parent/package and flag candidate/custody/attempt gaps. Separately authorize paid probes
#### Scenario: Sealed handover
- WHEN reading handover or active attempt proof
- THEN check exact identity/seals and reject gaps/mismatches

### Requirement: External verification authority and data boundary
External/paid runs/retries/tunnels/automation SHALL need exact target/exposure/cost/credits/run-count authority. Except eligible bounded auto-review and verified standing $0 finish triggers.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel/auto-test/retry
- THEN refuse unapproved runs. Serve authorized builds only, tear down every tunnel and exclude source/credentials/live data/account operations
#### Scenario: Publication and preview
- WHEN granted push/preview can trigger automation
- THEN first check trigger authority, required local UI gates and separately approved pre-merge preview pause

### Requirement: Exact candidate and bounded planning verification
Guards SHALL check ignored inputs and clean disposable exact-SHA gates, share finite plan file/entry/byte/depth/output limits and verify safe new custom identity artifacts at draft/freeze/review/readback/archive.
#### Scenario: Candidate context contamination
- WHEN ignored inputs lack approval or gate checkout/evidence SHA mismatches
- THEN reject pending a clean isolated exact-candidate run
#### Scenario: Inventory budget exceeded
- WHEN plan exceeds aggregate bounds or safe full read fails
- THEN reject without partial digest or planted fallback
#### Scenario: Intent-Driven artifact
- WHEN custom schema emits safe regular artifact such as `adr/0001-decisions.md`
- THEN bind matching draft/commit inventories, independent review, exact plan hashes and mode-bound approval. Add/remove/edit/substitution voids identity. Record-only archive preserves relative path/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN change contains `evidence/`, hidden paths except root `.openspec.yaml`, aliases, links or non-regular entries
- THEN exclude evidence/hidden paths from approval/exports. Refuse unsafe inclusions. Keep approved inventory interpretation/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL prove qualified pair/claim/settlement/handover before gates, candidate and continuation checks. Only orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN resuming delegation via `openspec-next`
- THEN resolve full change/workspace and relay limits. Inspect never launches
- AND select eligible outcome/group by approval/authority/dependencies/budget/stops
#### Scenario: Continue in native order
- WHEN settled handover matches assignment and post-worker scope/invariants pass
- THEN gate, own tasks/commits and obtain fresh independent read-only exact-candidate acceptance. Require predecessor acceptance for dependent groups. Gate approved Goal-First likewise
#### Scenario: Evidence or authority is missing
- WHEN custody/handover/review/gates lack proof or restrictions/grants block
- THEN keep candidate/attempt, report stop predicate and block dependents
- AND settlement grants no review/acceptance, wider authority, inline substitutes or publication
#### Scenario: Exact candidate receives an in-scope finding
- WHEN evidence verifies a routine in-scope defect within grant
- THEN use cumulative group correction budget or tighter limit. Gate and independently review exact successor. Stop on missing records, spent budget, material drift or containment failure. Never fabricate acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN reading published roles/routes
- THEN list exercised versions/clients/routes/roles and current package versions. Mark unqualified routes unsupported. Qualify live under bounded grant and independent supervisor. Prove local success/refusals

### Requirement: Native task completion admission
Adopting finish SHALL verify sealed zero-waiver parent review and sole allowed native edit before task-child admission. Keep separate review/gate SHAs.
#### Scenario: Accepted checkbox transition
- WHEN sole finish parent has passing gates and admitted zero-waiver review, and orchestrator ticks only accepted unchecked native tasks as `[x]`
- THEN verify sole `tasks.md` edit, same mode/other bytes and approved digests. Require task completion, promoted specs, clean disposable exact-head gate readback and separate child-SHA finish grant. Record reviewed parent, accepted child and task IDs. Keep review parent-bound
#### Scenario: Unproved checkbox claim
- WHEN parent/review/waiver/task ID/transition/mode/diff/digest/current spec/exact-head gates fail
- THEN reject admission. Require normal exact-candidate review/gates

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL verify integrated mode/phase/ceilings and external host pin in durable accounting. Allow automatic/separate grants. New budgets use tokens or explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified integrated parent selects budgets
- THEN enforce finite review/packet/applicable token caps or tighter grants in one durable per-change ledger across runs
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
Optional external CLI/MCP harness SHALL check exact candidate in standalone detached clone before final review/PR push. Seal JSON `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN final review/protected publication requires configured harness for candidate
- THEN bind cwd/scan target to clean standalone detached clone at candidate SHA. Host verifies sealed schema/ID/SHA/verdict. Require final review/pre-push pass. Rerun on SHA change
#### Scenario: Reject a linked or mismatched checkout
- WHEN clone is linked/attached/dirty, aliases mutable source or mismatches SHA
- THEN block launch. Withhold pass if return fails identity/cleanliness
#### Scenario: Harness disabled
- WHEN harness is disabled
- THEN apply existing independent review/protected finish rules
#### Scenario: Configured check needs separate authority
- WHEN harness exposes data, incurs cost or triggers automation
- THEN require separate prelaunch authority and independent review
#### Scenario: Repository-local harness example
- WHEN illustrating harness and standing $0 triggers
- THEN show local Aikido/`aikido_deep_review`, generic detached-clone/result contracts and linked-worktree `git ls-files` failure. Portable skills exclude Aikido adapters/deps

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority/checkpoints/external settings/native schemas/protected closure.
#### Scenario: Current role and schema setup
- WHEN configuring role/optional native schema
- THEN sync effective settings, routes/limits, fixture/live proof and decisions in guides. Keep frozen native identity/evidence checks
#### Scenario: Review and closeout text
- WHEN following finish guidance
- THEN cover exact-candidate harness setup/evidence, Aikido/trigger examples and explicit issue closure after accepted integration/verified archive. No closure PR auto-close

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Keep non-review tuples/version policy. Direct-CLI binds client/model/effort if set/timeout/concurrency/trusted accounting.
#### Scenario: Resolve a supported explicit binding
- WHEN selecting enabled role/supported values
- THEN bind approved CLI/OpenSpec opener settings deterministically and verify effective binding. Non-AI harnesses use own settings only
#### Scenario: Reject missing or unsupported role settings
- WHEN required setting is absent/ambiguous/overridden/unsupported
- THEN block dispatch, name predicate and forbid global settings/adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL retain applicable audited floors, optional inclusive ceilings, exact pins and explicit opt-outs from comparison.
#### Scenario: Compare observed versions
- WHEN comparison is enabled
- THEN accept matching version/range. Keep identity/qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN comparison is explicitly disabled
- THEN retain observed version/audit state. Identity/settings/boundary failures block

### Requirement: Moderated external host discovery and setup
Discovery SHALL be fast, read-only and redacted on supported desktops. Preview external paths/exact bytes/raw SHA-256. Match confirmation before write.
#### Scenario: Discover installed or unavailable tools
- WHEN discovering clients/OpenSpec
- THEN report paths/versions/options/missing tools/unknowns
#### Scenario: Dry-run approved role choices before writing
- WHEN selecting reviewer client/model/optional effort/timeout/packet concurrency
- THEN preview minimal host and requested role/opener files. Normal auth needs no relay/tier/cloned home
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
Local/CI gates SHALL preserve behavior/security assertions, fixture isolation and explicit HOME. Test original supervisor settlement and single handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolating launch/termination/original-attempt recovery/replay tests
- THEN distinguish live/exited launchers, seal one late handover via original supervisor and replay without `ESRCH` or false success
#### Scenario: Isolated performance comparison
- WHEN parallelizing/sharding seven slow suites with isolated fixtures
- THEN keep assertions, aggregate failures and run each required test once. Compare against ~8–12 s on documented same-class runner. Keep serial and log isolation nondeterminism

### Requirement: Operator-signed review cap extension
Host-retained operator-signed grants SHALL bind exact plan/change/ledger. Extend eligible caps prospectively within original ceilings/scope. Keep pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- WHEN host verifies signature/grant ID/window/frozen plan/digest/change/execution grant/ledger ID/eligible cap
- THEN record once and apply within ceilings prospectively. Keep accounting/uncertainty/restrictions/exact-candidate proof
#### Scenario: Refuse invalid or competing extensions
- WHEN authority/identity/ledger/caps are invalid, stale, replayed, ambiguous or excessive
- THEN refuse increase, serialize claims and stop on unavailable budget. Require retry authority

### Requirement: Direct contained review launch guidance
Published examples SHALL show standalone Node launch with exact bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN using candidate/approach launch docs
- THEN use `node …/review-candidate.mjs` with host permission checks and separate offline prep/live admission/replay/readback

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, and keep prior pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate is verified
- THEN verify exports/shared bytes/versions/links/runnable examples. Sync README, root/skill contracts and Claude/OpenSpec install, workflow, review config, backends, worker runtime, reviewer and runbook/tutorial. Cap spec at 63,488 UTF-8 bytes. Keep archives and indispensable documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins reviewer for planning/execution/finish
- THEN keep exact policy/pins/captures, zero-waiver checks and authority. Change defaults only under adopting parent. If migration breaks admission/finish, verify/retain minimal exact field and document applicability. Refuse mixed/unknown replay schemas

### Requirement: Intent-first operator prompting guidance
Public tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN following proposal/local delivery
- THEN show 3–4 turns through protected finish with authority stops and separate approval/grant. Explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit` and agent policy/SHA checks without pasting/lookup
#### Scenario: Briefs
- WHEN drafting briefs
- THEN show fail-closed goal fallback, invariants vs adaptable assumptions and essential mechanisms only. Separate plan/run acceptance. Verify pins read-only before proposal. Distinguish eligibility/stops from budgeted recovery
#### Scenario: Exceptions
- WHEN handling failure/handoff
- THEN visualize exceptions and Never Auto-Approves for exact approval, scope/safeguards, separate spend/external grants, protected publication and post-release profiles. Cover bounded fixes, evidenced escalation/resume, fresh sessions at settlement or ~60% context, and reload after granted sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link tutorial's portable Codex CLI launch and approval troubleshooting.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, `/status` for writable roots and distinction between sandbox approval and delivery authority. Prefer `apply_patch` and direct `review-candidate.mjs`. Explain heredoc/redirect/compound prefix mismatches. Show approved `gh auth status` recheck before auth changes for workspace-write network errors

### Requirement: Isolated parallel gate capture
Delivery SHALL seal all exact-revision gate results/provenance from concurrent isolated runs.
#### Scenario: Capture independent gates
- WHEN authorized gates include tests, build, strict OpenSpec, issue-required metadata and configured Hermes v16
- THEN seal argv/revision/output/exit status from separate exact snapshots. Require mandatory passes and verified isolation/snapshot integrity
#### Scenario: Incomplete or unsafe capture
- WHEN gates fail, are omitted, interfere or lack revision/isolation proof
- THEN reject bundle, retain failure and use full sequential gates if eligible

### Requirement: Verified checkbox-only gate inheritance
Task-child fast path SHALL verify direct parent's passing full gates and authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN exact parent passed full gates and child proves only eligible `tasks.md` ticks
- THEN run exact-child strict OpenSpec, issue-required metadata and task proof. Keep parent bundle and both SHAs. Claim only executed child gates
#### Scenario: Any unproved edge
- WHEN child edits code/mode/other files/ineligible tasks or parent proof is missing/stale
- THEN deny inheritance. Require full exact-child bundle

### Requirement: Measured test-suite performance
Workflow SHALL time comparable runners and keep behavioral/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN profiling/optimizing full suite
- THEN retain both runs' total wall/CPU and five slowest suites on comparable runners. Require ≥50% wall/≥55% CPU reduction, ≤26 s wall/380 CPU-s at 32 cores and ≤58 s wall/240 CPU-s at four local cores (`taskset -c 0-3 npm test`). Observe Actions 4-vCPU CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN refactoring repetitive subprocess tests/tombstones/archive assertions/literal pins
- THEN retain behavior/security checks, positive/negative real CLI smoke, active/archive metadata, synthetic promotion and export budgets. Meet baseline aggregate V8 line/branch/function coverage across scripts/skills, ≥90% lines for review-preflight.mjs, passing parallel/serial tests, reliable contention and local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery or independent review caches/batches Git reads
- THEN cache only immutable full-OID object/tree/ancestry/attribute-free diffs by verified physical store after live env/canonical-root/topology/no-attribute checks. Refuse grafts/replace refs/alternates. Keep status live

### Requirement: Bounded driver commands
Delivery SHALL provide deterministic machine-readable gate-capture, PR-watch and finish-preflight.
#### Scenario: Observe a PR
- WHEN watching a PR at HEAD
- THEN bound polls and report HEAD changes/failure/completion/timeout. Forbid publish/merge/retry
#### Scenario: Preflight and capture
- WHEN requesting preflight/capture
- THEN verify identity/authority, report gaps and preserve finish admission

### Requirement: Direct Driver and prospective policy
Separate Operator, Supervisor, Driver and independent Reviewer. New policy SHALL require verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN parent adopts direct work without exclusive workers
- THEN Driver owns bounded planning/code/tests/docs/tasks/Git. Review stays independent/read-only
#### Scenario: Earlier plan
- WHEN approval bound earlier parent
- THEN keep original policy/authority

### Requirement: Bounded mechanical companions
Allow declared scoped-package mechanical edits only. Root AGENTS.md SHALL list wiki-delivery-sync version pins.
#### Scenario: Required companion
- WHEN scoped skill needs allowed version/inventory edit
- THEN preflight names assertion and verifies old/new package metadata
#### Scenario: Unauthorized drift
- WHEN edit is unrelated or materially out of scope
- THEN stop for new authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packet/round bounds (two rounds by default). Keep tighter limits and earlier ceilings.
#### Scenario: Tighter grant
- WHEN operator lowers limit
- THEN apply at launch and settlement
#### Scenario: Legacy frozen plan
- WHEN frozen under USD policy
- THEN replay pinned policy without ledger conversion/reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL refuse unapproved ignored inputs and cap contributor planning files and bytes.
#### Scenario: Ignored dependency override
- WHEN worktree has unapproved ignored override such as `node_modules`
- THEN refuse verification
#### Scenario: Approved generated output
- WHEN generated output passes safe-path checks
- THEN allow only approved output
#### Scenario: Oversized contributor inventory
- WHEN inventory overflows or bounded read fails
- THEN refuse without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory is within bounds
- THEN preserve identity and coverage

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤44 files with scripts ≤42,000 B. Current wiki delivery and integration specs SHALL stay ≤36,000 B and ≤34,500 B respectively.
#### Scenario: Verify the refactored distribution
- WHEN running candidate and affected gates
- THEN inventory/byte checks show zero alerts. Preserve entrypoints, exports, exit codes, fields and fail-closed checks. Import each script in isolation without running its CLI

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. Archive SHALL default omitted `--repo` to the current directory and require a checkout root.
#### Scenario: Discover local CLI usage
- WHEN passed `--help`
- THEN print usage to stdout and exit zero without checkout inspection or writes

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and expose package/size `headroomAlerts`. Project archive UTF-8 bytes singly and combined. Warn at 38,250, fail above 45,000 and combine passing projections only. Fail on CI publishing pin, shard coverage or active guide test-path drift.
#### Scenario: Headroom targets met
- WHEN package/size warnings are absent
- THEN `headroomAlerts` is empty
#### Scenario: Detect pre-push drift
- WHEN projected size hits a bound, native CI matrix drifts or a root/top-level docs guide names a missing test
- THEN report spec, matrix source or guide path
#### Scenario: Resolve guide-relative test links
- WHEN active guide references tests via `./` or `../`
- THEN resolve from guide directory
#### Scenario: Read matrix assertions from JavaScript
- WHEN matrix tests contain comments/quotes
- THEN preserve token boundaries and compare static assertions to CI matrix
