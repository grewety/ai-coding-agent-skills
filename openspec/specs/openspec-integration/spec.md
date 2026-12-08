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
Package SHALL act only in adopted scope. Installation grants no authority. No parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills/records exist
- THEN keep them in place
- WHEN only planning is authorized
- THEN withhold executor, task execution, Git publication and integration
- AND isolate scaffolding, apply plan-commit policy and check separate run/publish grants
#### Scenario: Router chaining
- WHEN router chains workflows or opt-in Lifecycle Actions suggest/auto-run
- THEN grant no Git/GitHub, ticket, spend or publication rights
- AND require ULID naming, charter-v1 review, frozen approval, Driver-only task/Git writes and separate finish
- AND name missing skills and halt dependent steps
- AND archive only via authorized `/openspec-delivery finish`

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided plan or immutable Goal-First contract; review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN approved Task-Guided task/gate changes
- THEN reject old digest
- AND only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN reject stale review
- AND reuse at finish requires verified task-child, PR-fix or reviewed rebase, plus successor gates and authority
- AND readiness names both SHAs and proof
#### Scenario: Changed Goal Contract
- WHEN approved outcome/scope/invariant/exclusion/gate/local authority changes
- THEN refuse old approval

### Requirement: Truthful integrated evidence
Post-merge receipts SHALL require passing exact-revision gates, candidate ancestry and conservative freshness.
#### Scenario: Independent clone
- WHEN another clone has required Git objects
- THEN validate without shared Git common directory
#### Scenario: Failed or stale verification
- WHEN gate fails or later product edits lack verification
- THEN reject receipt without repair or discard

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery-operations. Existing bundles SHALL gain no prerequisites, selections or activation. No second phase skill set.
#### Scenario: Complete package inventory
- WHEN built
- THEN ship complete canonical-version ZIP/endpoint packages
- AND OpenSpec ZIP contains only byte-identical openspec-delivery, openspec-next, git-commit-message and capability-wireframes
- AND autonomous-orchestration selects only autonomous-implementation-review. Only delivery-operations ships release-train-supervisor and wiki-delivery-sync and ships only those two
- AND sync marketplace/metadata/packaging tests/docs on version bumps

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL document/review only. No spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN required issue lacks creation authority/connectivity
- THEN keep `github_issue: null` pending approval; no PR or invented issue
#### Scenario: Overlapping specifications
- WHEN active changes edit one capability spec
- THEN reconcile explicitly before merge

### Requirement: Risk-focused documentation issue
If adopted, authorized proposals SHALL use risk template and create/reuse one verified issue before approval. No ISO/IEC 27001 claim. Install/metadata migration grant no issue writes.
#### Scenario: Issue content and approval
- WHEN documenting/approving a proposal
- THEN record impact/authorization/request/blast radius/risk/authority. Never copy `tasks.md`
- AND omit prospective review/merge/closure. Keep issue editable and bind approval to retained revisions

### Requirement: Change name is the identity
Paths/issues/PRs/evidence SHALL use full change name. Preserve names and `change/<full-name>` through review.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN mint `<slug>-<lowercase-ulid>` once before scaffolding or reuse it. Ask on ambiguity. Naming grants no writes
- AND validate brief's pre-minted lowercase ULID against active/archive collisions and reuse full ID for worktree/branch/change/issue
#### Scenario: Lookup and citation
- WHEN resolving/citing/documenting a change
- THEN report name/path/branch read-only. Reject malformed input/repeated flags/discovery symlinks
- AND cite full name/optional artifact role. Claim actual archive lookups only. Omit active/guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits same capability
- THEN stop for reconciliation under any name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review and finding disposition. Finish reuse requires independently verified task-child, PR-fix or reviewed rebase.
#### Scenario: Implementer reviews itself
- WHEN only implementer session can review
- THEN block merge/branch deletion
#### Scenario: Reviewed candidate rebase
- WHEN evaluating rebased HEAD readiness
- THEN verify lineage, successor gates and authority
- AND readiness names both SHAs and proof
- AND failed proof requires exact-head review

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Local validator independently enforces path-only deltas without frontmatter. Hash identity/navigation metadata in plan digest. Exclude progress/approval/PR state.
#### Scenario: Identity and validation
- WHEN reading back the issue
- THEN only proposal records full URL. Post-approval changes need reapproval
- WHEN archiving artifacts
- THEN preserve change identity/capability-only current specs. Same-files vault queries archive without another tracker
- WHEN metadata has duplicate keys/bad types/unsupported fields/path conflicts or delta frontmatter
- THEN fail read-only validation without repair/bypass

### Requirement: Short bounded delivery invocations
Adopters SHALL allow orchestrator setup/bootstrap/gates/task edits/previewed autonomous local commits for eligible approved goals/groups. Operator limits persist and override defaults.
#### Scenario: Next approved local group
- WHEN operator invokes `/openspec-next` in verified current Task-Guided context
- THEN reconcile tasks/approval/deps/interruptions. Advance one eligible unfinished group under inherited policy
- AND infer no approval, write nothing remotely and start no other change
#### Scenario: Inspect or restricted execution
- WHEN operator requests inspect-only/no commits
- THEN inspect read-only, keep no-commit work and claim no clean candidate
- AND block ambiguity, missing approval or ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN operator invokes adopted `/openspec-delivery finish <name>`
- THEN resume protected publication, integrated gates, factual receipt/archive, acceptance-bound issue closure and clean worktree retirement within grant
- AND renew review/gates on candidate change. Independently proved task-child, PR-fix and reviewed rebase still need exact-head gates
- AND skip merged work. No authority for branch deletion/bypass/release/next change
#### Scenario: Next approved local goal
- WHEN operator grants verified change a local Goal-First run
- THEN run local gates and fresh independent review, preview authorized commit and avoid mid-run task prompts
- AND stay in dedicated worktree within held restrictions/budgets

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview create/reuse/lookup/reconcile/retire read-only for the same change. Authorized orchestrator executes and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup has captured clean, collision-free base
- THEN preview exact outside-checkout worktree argv read-only. Prepare before parallel scaffolding. Follow bootstrap docs
#### Scenario: Resume and retirement
- WHEN verified registered dedicated worktree owns branch
- THEN reuse and keep dirty/interrupted work
- AND retire only at clean exact HEAD with reachable closure, ignored-file checks and verified absence. No force. Keep refs. Verify earlier same-change worktree ownership

### Requirement: Context-aware next steps
Non-terminal Next-Step Footer SHALL derive one ready input or 2–4 choices from versioned status/retained observations without relaying policy.
#### Scenario: Inspect a checkpoint
- WHEN inspecting or stopping
- THEN report change/mode/branch/exact HEAD/frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions/invariants/drift, gaps and next action
- AND inspect/init stay read-only. Paid probes/profile updates need separate grants
#### Scenario: Resume in context
- WHEN phase boundary, context limit or wait needs new session
- THEN supply standalone change/state/worktree/records starter. Keep predecessor until successor verifies exact HEAD/digest/ownership/pane/grant
- AND rotate only at safe checkpoint with separate authority and original settlement proof
#### Scenario: Blocked route
- WHEN package/binding is absent or mismatched, or phase blocks
- THEN report predicate, safe choice and evidence. No substitutes, launches or profile edits

### Requirement: Restricted Git child environment
Evidence/workspace Git helpers SHALL forward only documented inherited allowlist values and reject even empty topology/command-config overrides before Git.
#### Scenario: Overrides and unrelated values
- WHEN refused override exists, even Windows case variants
- THEN fail before Git without reading value or continuing silently
- WHEN unrelated inherited values inject credentials/execution
- THEN read/forward neither. Prove via synthetic getters and real child-env tests without credentials
#### Scenario: Platform-specific names
- WHEN resolving allowlisted names
- THEN Windows folds case and rejects ambiguous aliases. Linux/macOS match exact case. Require native proof

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward set `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM` and `GIT_CONFIG_NOSYSTEM` as trusted selectors. Leave absent selectors unset. No override injection or sandbox claim.
#### Scenario: Fixture and default configuration
- WHEN documented selectors choose/disable synthetic global/system config
- THEN forward even empty values. Never revert to host config
- WHEN selectors are absent
- THEN leave unset. Trust executable paths, home/config locations and Git config

### Requirement: Preserved Git integrity controls
Preserve fixed replace-object/optional-lock settings, neutralized fsmonitor and topology/identity/ancestry/dirty-work checks. Refusal SHALL grant no repair/discard/redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with replace-object/optional-lock/locale controls
- THEN child Git gets `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0`, `LC_ALL=C` and neutralized fsmonitor
- WHEN replace-ref/graft/topology/identity/ancestry/dirty-work checks fail
- THEN refuse and preserve work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute, normalized and canonical. Refuse C0/DEL and symlinks. Check overlap.
#### Scenario: Control-character equivalence
- WHEN comparing all UTF-16 units and sample Unicode strings to original rule
- THEN equivalently reject code <32 or 127. Keep independent checks

### Requirement: Complete-package security acceptance
Seven complete packages SHALL pass unchanged trusted community scanner/negative controls. Ban exclusions, suppression, bypass and prototype-only scans. Keep authority bounds.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes but complete package is blocked
- THEN withhold acceptance and retain failures
#### Scenario: Clarified authorization wording
- WHEN clarifying scanner-flagged issue authority text
- THEN require adoption and bounded issue writes; installation or planning alone grants no other effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting hardened candidate
- THEN verify inventory, affected versions/docs, native Linux/macOS/Windows, whole-package scans and independent exact-candidate review
- AND block completion on missing native evidence/open findings. Simulations/release claims cannot substitute

### Requirement: Bounded breaking-upgrade discovery
Before lock, planning SHALL allow bounded local probes in disposable scratch/config for declared breaking dependency/runtime/CLI assumptions.
#### Scenario: Observe real behavior
- WHEN sources conflict or lack evidence
- THEN use isolated credential-free HOME/USERPROFILE/XDG_CONFIG_HOME/caches. No source/profile writes
- AND inform planning only. No execution acceptance/external authority

### Requirement: Structured preflight and delivery status
Preflight/policy/reconcile/status/verified handover SHALL emit deterministic JSON. Inspect preserves repo/profile/remote/workers. Paid/write checks require separate authority/evidence.
#### Scenario: Read-only status
- WHEN inspecting via `--json`
- THEN report verified change, mode, state, candidateSha, planDigest, activeAttemptId, stopPredicate, contextHint and recommendedNextAction
- AND show uncertainty, reproduce output for identical evidence and never auto-run advice
#### Scenario: Startup and recovery
- WHEN read-only preflight or resume reconciliation
- THEN before dispatch report P1–P8/readiness, verify integrated parent/package identity and flag candidate/custody/attempt uncertainty. Fresh paid probes need separate grants
#### Scenario: Sealed handover
- WHEN reading role handover or active attempt evidence
- THEN verify exact identity/seals. Reject incomplete or mismatched evidence

### Requirement: External verification authority and data boundary
External/paid runs/retries/tunnels/automation SHALL need exact target/exposure/cost/credits/run-count authority, except eligible bounded auto-review and verified standing $0 finish triggers.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel, auto-test or retry
- THEN refuse unapproved runs, serve only authorized builds, always tear down tunnels and exclude source/credentials/live data/account operations
#### Scenario: Publication and preview
- WHEN authorized push/preview can trigger external automation
- THEN first check trigger authority, required local UI gates and separately approved pre-merge preview pause

### Requirement: Exact candidate and bounded planning verification
Guards SHALL check ignored inputs and clean disposable exact-SHA gates, share finite plan file/entry/byte/depth/output limits and verify safe custom artifacts for new identities at draft/freeze/review/readback/archive.
#### Scenario: Candidate context contamination
- WHEN ignored inputs lack approval or gate checkout/evidence SHA differs from candidate
- THEN reject until observing a clean isolated exact-candidate run
#### Scenario: Inventory budget exceeded
- WHEN planning exceeds aggregate bounds or safe full read fails
- THEN reject snapshot without partial digest or planted fallback
#### Scenario: Intent-Driven artifact
- WHEN native custom schema emits safe regular artifact such as `adr/0001-decisions.md`
- THEN bind matching draft/committed inventories, independent review, exact plan hashes and mode-bound approval
- AND later add/remove/edit/substitution voids identity. Record-only archive preserves relative path/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN change contains `evidence/`, hidden paths other than root `.openspec.yaml`, aliases, symlinks or non-regular entries
- THEN exclude evidence/hidden paths from approval/exports. Refuse unsafe inclusions
- AND approved plans retain original inventory interpretation/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL verify qualified pair/claim/settlement/handover before gates, exact-candidate and continuation checks. Only orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN operator resumes delegated change via `openspec-next`
- THEN resolve full change/workspace and relay original limits
- AND inspect never launches. Delivery selects eligible outcome/group by approval/authority/deps/budget/stops
#### Scenario: Continue in native order
- WHEN settled handover matches assignment and post-worker scope/invariants pass
- THEN gate, own tasks/commits and obtain fresh independent read-only exact-candidate acceptance
- AND dependent Task-Guided groups await predecessor acceptance. Same gates apply to approved Goal-First outcome
#### Scenario: Evidence or authority is missing
- WHEN custody/handover/review/gates lack proof or restrictions/separate grants bar progress
- THEN keep candidate/attempt, report stop predicate and start no dependents
- AND settlement grants no review/acceptance, wider grants, inline substitutes or implied publication
#### Scenario: Exact candidate receives an in-scope finding
- WHEN verified evidence finds routine in-scope defect within grant
- THEN use retained cumulative group correction budget or tighter limit. Rerun successor exact-SHA gates and independent review
- AND stop on missing records, spent budget, material drift or containment failure. Never synthesize acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN reading published roles and routes
- THEN list exercised versions/clients/routes/roles and current package versions. Mark unqualified routes unsupported
- AND qualify live under bounded grant with independent supervisor. Prove success and fail-closed behavior locally

### Requirement: Native task completion admission
Adopting finish SHALL recheck exact parent's sealed zero-waiver result and sole allowed native edit before task-child admission. Keep separate review/gate SHAs.
#### Scenario: Accepted checkbox transition
- WHEN sole finish parent is admitted, zero-waiver and reviewed/gated and orchestrator ticks only accepted unchecked native tasks as lowercase `[x]`
- THEN verify sole `tasks.md` edit, matching mode/other bytes and approved digests
- AND require complete native tasks, promoted specs, clean disposable exact-head gate readback and separate child-SHA finish grant
- AND record reviewed parent, accepted child and task IDs. Keep review parent-bound
#### Scenario: Unproved checkbox claim
- WHEN parent, review, waiver, task ID, status transition, mode, exact diff, digest, current spec or exact-head gates fail
- THEN deny admission. Outside exception require normal exact-candidate review/gates

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL verify integrated-parent mode/phase/ceilings/external host pin with durable accounting. Allow automatic/separate grants. New budgets use tokens or explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified integrated parent selects budget policy
- THEN enforce finite review/packet/applicable token caps or tighter grants in one durable ledger per change across runs
#### Scenario: Concurrent or resumed automatic use
- WHEN proposing eligible automatic launch
- THEN verify review identity/phase/host hash/scope. Serialize bounded accounting before contact and prevent replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN phase/pin/bound/accounting is unverified or exceeded
- THEN refuse launch. Only matching signed extensions raise eligible caps within integrated ceiling
#### Scenario: Single-run authority
- WHEN explicit admission/retry/inherited single-run policy applies
- THEN require exact separate budget/exposure authority. Review grants no execution/approval/finish/profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness SHALL check exact candidate in standalone detached clone before final review/PR push. Seal JSON `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN final review/protected publication starts for committed candidate with configured harness
- THEN bind cwd/scan target to clean standalone detached clone at that SHA. Host verifies sealed schema/ID/SHA/verdict
- AND require verified passing evidence at final review/pre-push. Rerun on SHA change
#### Scenario: Reject a linked or mismatched checkout
- WHEN proposed clone is linked/attached/dirty, aliases mutable source or mismatches SHA
- THEN refuse launch. Seal no pass if return fails required identity/cleanliness
#### Scenario: Harness disabled
- WHEN no harness is configured
- THEN use existing independent review/protected finish rules
#### Scenario: Configured check needs separate authority
- WHEN configured harness exposes data, costs money or triggers external automation
- THEN require separate prelaunch authority and independent review
#### Scenario: Repository-local harness example
- WHEN showing local harness and standing $0 trigger examples
- THEN show local Aikido/`aikido_deep_review`, generic detached-clone/result contracts and linked-worktree `git ls-files` failure
- AND portable skills exclude Aikido-specific adapters/dependencies

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority/checkpoints/external settings/native schemas/protected closure.
#### Scenario: Current role and schema setup
- WHEN operator configures role/optional native schema
- THEN sync guides on effective settings, supported routes/limits, fixture/live evidence and decisions. Keep frozen native identity/evidence checks
#### Scenario: Review and closeout text
- WHEN following protected finish guidance
- THEN cover exact-candidate pre-PR harness setup/evidence, Aikido/trigger examples and explicit issue closure after accepted integration/verified archive. Omit closure PR auto-close

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Keep non-review tuples/version policy. Direct-CLI binds client/model/optional effort/timeout/concurrency/trusted accounting.
#### Scenario: Resolve a supported explicit binding
- WHEN operator selects enabled role/supported values
- THEN deterministically bind approved settings to selected CLI/OpenSpec opener and verify effective binding. Non-AI harnesses use only own settings
#### Scenario: Reject missing or unsupported role settings
- WHEN required setting is missing/ambiguous/overridden/unsupported
- THEN refuse dispatch, name failed predicate and allow no global settings/adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL keep audited floors, optional inclusive ceilings, exact pins and explicit comparison opt-outs for applicable routes.
#### Scenario: Compare observed versions
- WHEN version comparison is enabled
- THEN accept matching version/range; retain identity/qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN version comparison is explicitly disabled
- THEN keep observed version/audit state. Identity/effective settings/boundary failures still block

### Requirement: Moderated external host discovery and setup
Discovery SHALL be fast, read-only and redacted on supported desktops. Preview external paths/exact bytes/raw SHA-256. Match confirmation before write.
#### Scenario: Discover installed or unavailable tools
- WHEN discovering installed clients and OpenSpec
- THEN report paths/observed versions/options/missing tools/unknown facts
#### Scenario: Dry-run approved role choices before writing
- WHEN operator selects reviewer client/model/optional effort/timeout/packet concurrency
- THEN preview minimal host and requested role/opener outputs. Normal auth needs no relay/tier/cloned home
#### Scenario: Refuse conflicting or changed destinations
- WHEN confirmation is stale or destination is repo/live profile/unsafe/unapproved
- THEN refuse writes. Keep files/profiles/credentials. Infer/install nothing
#### Scenario: Report the observed Grok version
- WHEN trusted installed Grok emits recognized version
- THEN report version and support legacy Implementer identity output
#### Scenario: Stage an explicit alternative reviewer
- WHEN operator chooses supported reviewer
- THEN verify exact client/effective settings and report blockers without fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL preserve behavioral/security checks, isolated mutable fixtures and explicit HOME. Test original supervisor settlement and single handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolated tests exercise launch/termination/original-attempt recovery/replay
- THEN distinguish live/exited launchers. Original supervisor seals one late handover. Replay matches without `ESRCH` or false pass
#### Scenario: Isolated performance comparison
- WHEN running seven slow suites in isolated parallel/sharded fixtures
- THEN preserve assertions, aggregate failures and run each required test once
- AND time both on same documented runner class against ~8–12 s. Keep serial and record blocker on nondeterministic isolation

### Requirement: Operator-signed review cap extension
Host-retained operator-signed grants SHALL bind exact plan/change/ledger. Extend eligible caps prospectively within original integrated ceilings/scope and keep pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- WHEN host verifies signature/grant ID/window/frozen plan/digest/change/execution grant/ledger ID/eligible cap
- THEN record once, apply prospectively within original ceilings and keep accounting/uncertainty/restrictions/exact-candidate evidence
#### Scenario: Refuse invalid or competing extensions
- WHEN authority/identity/ledger binding/caps are invalid, stale, replayed, ambiguous or excessive
- THEN refuse increase, serialize claims, stop on unavailable budget and require retry authority

### Requirement: Direct contained review launch guidance
Published examples SHALL show standalone Node launch with exact bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN following candidate/approach launch docs
- THEN call `node …/review-candidate.mjs` with host permission checks. Separate offline prep/live admission/replay/readback

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, and keep prior pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate is verified
- THEN verify exports/shared bytes/versions/links/runnable examples. Sync README, root/skill contracts, Claude/OpenSpec installation, workflow, review config, backends, worker runtime, reviewer, runbook/tutorial
- AND cap this spec at 63,488 UTF-8 bytes. Keep archive intact. Retain retired refs only for indispensable documented receipt fields
#### Scenario: Review governed by an existing plan parent
- WHEN original integrated parent pins prior reviewer for planning/execution/finish
- THEN keep exact policy/pins/captures, zero-waiver checks and approved authority. Defaults change only under adopting parent
- AND if migration breaks active admission/finish, verify/retain minimal exact field and document applicability. Reject mixed/unknown replay schemas

### Requirement: Intent-first operator prompting guidance
Public tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN following proposal/local delivery
- THEN show 3–4 turns through protected finish and all authority stops, including separate approval/local grant
- AND explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit` and agent policy/SHA checks without pasting/lookup
#### Scenario: Briefs
- WHEN drafting a brief
- THEN include fail-closed goal fallback, distinguish invariants/adaptable assumptions and prescribe only essential mechanisms
- AND separate plan/run acceptance, verify pins read-only before proposal and clarify eligibility/stops vs budgeted recovery
#### Scenario: Exceptions
- WHEN facing failure or handoff
- THEN visualize exceptions and Never Auto-Approves for exact approval, scope/safeguards, separate spend/external grants, protected publication and post-release profiles
- AND cover bounded fixes, evidenced escalation/resume, fresh sessions at settled phases or ~60% context and reload after authorized sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link tutorial's portable Codex CLI launch and approval troubleshooting.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, `/status` for writable roots and sandbox approvals vs delivery authority
- AND prefer `apply_patch` and direct `review-candidate.mjs`. Explain heredoc/redirect/compound-wrapper prefix mismatches
- AND show approved `gh auth status` rechecks for misleading workspace-write network failures before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL seal all exact-revision gate results/provenance from concurrent isolated runs.
#### Scenario: Capture independent gates
- WHEN authorized gates include tests, build, strict OpenSpec, issue-required metadata and configured Hermes v16
- THEN use separate exact-revision snapshots. Seal argv/revision/outputs/exit statuses
- AND require all mandatory gates pass and verified isolation/snapshot integrity
#### Scenario: Incomplete or unsafe capture
- WHEN gate fails, is omitted, interferes or lacks revision/isolation proof
- THEN fail bundle. Keep failure. Use full sequential fallback if eligible

### Requirement: Verified checkbox-only gate inheritance
Task-child fast path SHALL verify direct parent's passing full gates and authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN exact parent passed full gates and only eligible `tasks.md` ticks are proved
- THEN run exact-child strict OpenSpec, issue-required metadata and task proof. Keep parent bundle and both SHAs
- AND claim no child execution for skipped gates
#### Scenario: Any unproved edge
- WHEN child edits code/mode/other files/ineligible tasks or parent proof/evidence is missing/stale
- THEN deny inheritance and require full exact-child bundle

### Requirement: Measured test-suite performance
Workflow SHALL time comparable runners and preserve behavioral/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN profiling/optimizing full suite
- THEN retain both full-suite wall/CPU and five slowest suite times on comparable runner
- AND require ≥50% wall/≥55% CPU reduction, ≤26 s wall/380 CPU-s on 32 cores and ≤58 s wall/240 CPU-s on four local cores (`taskset -c 0-3 npm test`). Observe Actions 4-vCPU CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN refactoring repetitive subprocess tests/tombstones/historical archive assertions/literal version pins
- THEN keep behavioral/security checks, positive/negative real CLI smoke, active/archive metadata checks, synthetic promotion and export budgets
- AND require baseline aggregate V8 line/branch/function coverage or better across scripts/skills, ≥90% lines for review-preflight.mjs, passing parallel/serial tests, reliable contention and local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery or independent review caches/batches Git reads
- THEN cache only immutable full-OID object/tree/ancestry/attribute-free diff reads by verified physical store after live env/canonical-root/topology/no-attribute checks. Refuse grafts/replace refs/alternates. Keep live status

### Requirement: Bounded driver commands
Delivery SHALL offer deterministic machine-readable gate-capture, PR-watch and finish-preflight.
#### Scenario: Observe a PR
- WHEN watching a PR and HEAD
- THEN bound polling and report HEAD change/failure/completion/timeout. No publish/merge/retry
#### Scenario: Preflight and capture
- WHEN requesting finish preflight or capture
- THEN check identity/authority, report gaps and preserve finish admission

### Requirement: Direct Driver and prospective policy
Separate Operator, Supervisor, Driver and independent Reviewer. New policy SHALL require verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN adopting parent permits direct work without exclusive worker mode
- THEN Driver owns bounded planning/code/tests/docs/tasks/Git. Review remains independent/read-only
#### Scenario: Earlier plan
- WHEN approval used an earlier parent
- THEN retain original policy/authority

### Requirement: Bounded mechanical companions
Allow declared scoped-package mechanical edits only. Root AGENTS.md SHALL list wiki-delivery-sync version pins.
#### Scenario: Required companion
- WHEN scoped skill needs allowed version/inventory edit
- THEN preflight names exact assertion and matches old/new package metadata values
#### Scenario: Unauthorized drift
- WHEN edit is unrelated or substantively out of scope
- THEN stop for renewed authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packet/round guards (default two rounds). Keep tighter limits and earlier ceilings.
#### Scenario: Tighter grant
- WHEN operator lowers a limit
- THEN apply it at launch and settlement
#### Scenario: Legacy frozen plan
- WHEN frozen under USD policy
- THEN replay pinned policy; no ledger conversion/reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL refuse unapproved ignored inputs and cap contributor planning files and bytes.
#### Scenario: Ignored dependency override
- WHEN guarded worktree has unapproved ignored override such as `node_modules`
- THEN refuse verification
#### Scenario: Approved generated output
- WHEN approved generated output passes safe-path checks
- THEN allow only approved output
#### Scenario: Oversized contributor inventory
- WHEN inventory exceeds bounds or bounded read fails
- THEN refuse without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory is within bounds
- THEN preserve identity and coverage

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤44 files with scripts <46,000 B and current delivery-wiki and integration specs ≤36,000 B.
#### Scenario: Verify the refactored distribution
- WHEN running candidate and affected delivery gates
- THEN inventory and size checks report zero alerts and preserve entrypoints, exit codes, fields and fail-closed checks

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help`. Archive SHALL default omitted `--repo` to the current directory and require a checkout root.
#### Scenario: Discover local CLI usage
- WHEN passed `--help`
- THEN print usage to stdout and exit zero without inspecting or mutating the checkout

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and expose package and size warnings as `headroomAlerts`. Project per-change and combined archive UTF-8 bytes, warning at 38,250 and failing above 45,000. Combine only deltas that pass individual projection. Fail on CI publishing pin, shard coverage or active guide test-path drift.
#### Scenario: Headroom targets met
- WHEN no package or size warning fires
- THEN the alert array is empty
#### Scenario: Detect pre-push drift
- WHEN projected size hits a bound, native CI matrix parity fails, or a root guide or top-level docs guide names a missing test
- THEN report the relevant spec, matrix source or document path

#### Scenario: Resolve guide-relative test links
- WHEN an active guide references a test via `./` or `../`
- THEN resolve the target from the guide's directory

#### Scenario: Read matrix assertions from JavaScript
- WHEN matrix tests contain comments or quoted tokens
- THEN preserve lexical boundaries and compare the static assertions against the CI matrix
