---
metadata_version: 1
artifact: spec
capability: openspec-integration
---
# openspec-integration Specification

## Purpose
Define OpenSpec integration for controlled delivery.

## Requirements

### Requirement: Explicit workflow authority
Package SHALL act only in adopted scope. Installation grants no authority. No parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills or records exist
- THEN preserve them in place
- WHEN planning alone is authorized
- THEN withhold executor, task execution, Git publication and integration
- AND isolate scaffolding, follow plan-commit policy and verify separate run/publish grants
#### Scenario: Router chaining
- WHEN router chains workflows or opt-in Lifecycle Actions offer auto/suggest
- THEN grant no Git/GitHub, ticket, spend or publication rights
- AND require ULID naming, charter-v1 review, frozen approval, Driver-only task/Git writes and separate finish
- AND name missing skills and stop dependent steps
- AND keep active until authorized `/openspec-delivery finish` archives

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided plan or immutable Goal-First contract; review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN approved Task-Guided task or gate changes
- THEN reject old digest
- AND only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN reject old review for new candidate
- AND finish reuse needs verified task-child, PR-fix or reviewed rebase, successor gates and authority
- AND name both SHAs and proof in readiness
#### Scenario: Changed Goal Contract
- WHEN approved outcome, scope, invariant, exclusion, gate or local authority changes
- THEN reject execution under old approval

### Requirement: Truthful integrated evidence
Post-merge receipts SHALL require exact-revision gate passes, candidate ancestry and conservative freshness.
#### Scenario: Independent clone
- WHEN required Git objects exist in another clone
- THEN validate without shared Git common directory
#### Scenario: Failed or stale verification
- WHEN gate fails or unverified product content later changes
- THEN reject receipt without repair or discard

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery-operations. Existing bundles SHALL retain prerequisites, selections and activation. No second phase skill set.
#### Scenario: Complete package inventory
- WHEN built
- THEN ship complete canonical-version ZIP/endpoint packages
- AND OpenSpec ZIP contains only source-identical openspec-delivery, openspec-next, git-commit-message and capability-wireframes
- AND autonomous-orchestration selects only autonomous-implementation-review; delivery-operations selects only release-train-supervisor and wiki-delivery-sync, absent from existing bundles
- AND sync marketplace, metadata, packaging tests and docs on bumps

### Requirement: Documentation records are not the task authority
Issues/PRs SHALL only document/review. No spec/task authority or locks. Independent changes may plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN required issue creation lacks authority/connectivity
- THEN keep `github_issue: null` pending approval; no PR or invented issue
#### Scenario: Overlapping specifications
- WHEN active changes edit one capability spec
- THEN require explicit reconciliation before merge

### Requirement: Risk-focused documentation issue
Where selected, authorized proposals SHALL use risk template and create/reuse one verified issue before approval. No ISO/IEC 27001 claim or issue writes via install/metadata migration.
#### Scenario: Issue content and approval
- WHEN documenting or approving a proposal
- THEN record impact, authorization, request, blast radius, risk and authority; never copy `tasks.md`
- AND omit prospective review/merge/closure evidence, keep issue editable and bind approval to retained revisions

### Requirement: Change name is the identity
Paths, issues, PRs and evidence SHALL use full change name. Preserve names and keep `change/<full-name>` through review.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN mint `<slug>-<lowercase-ulid>` once before scaffolding or reuse full name; ask on ambiguity. Naming grants no writes
- AND validate brief's pre-minted lowercase ULID and no active/archive conflict; reuse full ID for worktree, branch, change and issue
#### Scenario: Lookup and citation
- WHEN resolving, citing or documenting a change
- THEN report name/path/branch read-only. Refuse bad inputs, repeated flags and discovery symlinks
- AND cite full name/optional artifact role. Claim only actual archive lookups; omit active/guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits the capability
- THEN stop for reconciliation regardless of name

### Requirement: Independent reviewer before merge
Merge/branch deletion SHALL require independent exact-candidate review and findings disposition. Finish reuse needs independently verified task-child, PR-fix or reviewed rebase.
#### Scenario: Implementer reviews itself
- WHEN only the implementer session can review
- THEN block merge/branch deletion
#### Scenario: Reviewed candidate rebase
- WHEN readiness evaluates rebased HEAD
- THEN verify lineage, successor gates and authority
- AND readiness names both SHAs and proof
- AND failed proof requires exact-head review

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Local validator independently enforces frontmatter-free path-only deltas. Keep metadata in plan digest, limited to identity/navigation. Exclude progress, approval and PR state.
#### Scenario: Identity and validation
- WHEN documentation issue is read back
- THEN only proposal records full URL; later correction needs reapproval
- WHEN archiving artifacts
- THEN keep change identity and capability-only current specs. Same-files vault queries archive without another tracker
- WHEN metadata has duplicate keys, wrong types, unsupported fields, path conflicts or delta frontmatter
- THEN fail read-only validation; no repair/bypass

### Requirement: Short bounded delivery invocations
Adopters SHALL allow orchestrator setup, bootstrap, gates, task edits and previewed autonomous local commits for eligible approved goals/groups. Operator limits override defaults and persist.
#### Scenario: Next approved local group
- WHEN operator invokes `/openspec-next` in verified current Task-Guided context
- THEN reconcile tasks, approval, deps and interruptions; advance one eligible unfinished group under inherited policy
- AND infer no approval, write nothing remotely and start no other change
#### Scenario: Inspect or restricted execution
- WHEN operator requests inspect-only or no commits
- THEN inspect read-only; preserve no-commit work without claiming clean candidate
- AND block ambiguity, missing approval or ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN operator invokes adopted `/openspec-delivery finish <name>`
- THEN resume protected publication, integrated gates, factual receipt/archive, acceptance-bound issue closure and clean worktree retirement within grant
- AND renew review/gates on candidate change; independently proved task-child, PR-fix and reviewed rebase exceptions still need exact-head gates
- AND skip merged work. No branch deletion, bypass, release or next change authority
#### Scenario: Next approved local goal
- WHEN operator grants local Goal-First run for verified change
- THEN run local gates and fresh independent review; preview authorized commit without mid-run task prompts
- AND stay in dedicated worktree within held restrictions/budgets

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview create/reuse/lookup, same-change reconciliation and retirement read-only. Authorized orchestrator executes and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup has a captured clean collision-free base
- THEN preview exact external worktree argv read-only. Prepare before parallel scaffolding; follow bootstrap docs
#### Scenario: Resume and retirement
- WHEN verified registered dedicated worktree owns branch
- THEN reuse and preserve dirty/interrupted work
- AND retire only clean exact HEAD with reachable closure, ignored-file checks and verified absence. No force. Keep refs; verify earlier same-change worktree ownership

### Requirement: Context-aware next steps
Use versioned status and retained observations for non-terminal Next-Step Footer. It SHALL offer one ready input or 2–4 choices without relaying policy.
#### Scenario: Inspect a checkpoint
- WHEN inspecting or stopping
- THEN report change, mode, branch, exact HEAD, frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions, invariants/drift, gaps and next action
- AND inspect/init are read-only; paid probes/profile updates need separate authority
#### Scenario: Resume in context
- WHEN boundary, context limit or wait needs new session
- THEN give standalone change/state/worktree/records starter; retain predecessor until successor verifies exact HEAD, digest, ownership, pane and grant
- AND require safe checkpoint, separate authority and original settlement proof for rotation
#### Scenario: Blocked route
- WHEN package/binding is absent/mismatched or phase blocked
- THEN report predicate, safe choice and evidence; exclude substitutes, launchers and profile edits

### Requirement: Restricted Git child environment
Evidence/workspace Git helpers SHALL forward only documented inherited allowlist values and refuse even empty topology/command-config overrides before Git.
#### Scenario: Overrides and unrelated values
- WHEN refused override exists, including Windows case variants
- THEN fail before Git without reading value or silently continuing
- WHEN unrelated inherited values inject credentials or execution
- THEN read/forward neither; synthetic getters and real child-env tests prove it without credentials
#### Scenario: Platform-specific names
- WHEN resolving allowlisted names
- THEN Windows matches case-insensitively, rejects ambiguous aliases; Linux/macOS match case-sensitively. Require native proof.

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward present `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM` and `GIT_CONFIG_NOSYSTEM` as trusted selectors. Keep absent selectors unset. No override injection or sandbox claim.
#### Scenario: Fixture and default configuration
- WHEN documented selectors choose synthetic global/system config or disable it
- THEN forward values, even empty; never revert to host config
- WHEN selectors are absent
- THEN leave unset; trust executable paths, home/config locations and Git config

### Requirement: Preserved Git integrity controls
Keep fixed replace-object/optional-lock settings, neutralize fsmonitor and preserve topology, identity, ancestry and dirty-work checks. Refusal SHALL grant no repair, discard or redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with replace-object, optional-lock or locale controls
- THEN Git children get `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0`, `LC_ALL=C` and neutralized fsmonitor
- WHEN replace-ref/graft, topology, identity, ancestry or dirty-work checks fail
- THEN refuse and preserve work

### Requirement: Equivalent workspace path rejection
Workspace paths SHALL be absolute, normalized and canonical. Refuse C0/DEL and symlinks; check overlap.
#### Scenario: Control-character equivalence
- WHEN comparing all UTF-16 units and sample Unicode strings to original restriction
- THEN reject code <32 or 127 equivalently; keep independent checks

### Requirement: Complete-package security acceptance
Seven complete packages SHALL pass unchanged trusted community scanner and negative controls. No exclusions, suppression, bypass or prototype-only scans. Keep authority bounds.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes but complete package is blocked
- THEN acceptance stays incomplete; retain failures
#### Scenario: Clarified authorization wording
- WHEN clarifying issue-authorization text flagged by scanner
- THEN require adoption and bounded issue writes; installation or planning alone grants no other effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting hardened candidate
- THEN verify inventory, affected versions/docs, native Linux/macOS/Windows, whole-package scans and independent exact-candidate review
- AND missing native evidence/open findings block completion. Simulations/release claims cannot substitute

### Requirement: Bounded breaking-upgrade discovery
Before lock, planning SHALL allow bounded local probes of declared breaking dependency/runtime/CLI assumptions in disposable scratch/config.
#### Scenario: Observe real behavior
- WHEN sources conflict or lack evidence
- THEN isolate credential-free HOME, USERPROFILE, XDG_CONFIG_HOME and caches; no source/profile writes
- AND inform planning only; no execution acceptance/external authority

### Requirement: Structured preflight and delivery status
Preflight, policy, reconcile, status and verified handover SHALL run with deterministic JSON. Inspect is read-only across repo/profile/remote/workers. Paid/write checks need separate authority/evidence.
#### Scenario: Read-only status
- WHEN inspecting via `--json`
- THEN report verified change, mode, state, candidateSha, planDigest, activeAttemptId, stopPredicate, contextHint and recommendedNextAction
- AND surface uncertainty, return identical output for identical evidence and never auto-run recommendations
#### Scenario: Startup and recovery
- WHEN read-only preflight or resume reconciliation
- THEN report P1–P8/readiness, verify integrated parent/package identity and flag candidate/custody/attempt uncertainty before dispatch. Fresh paid probes need separate grants.
#### Scenario: Sealed handover
- WHEN reading role handover or active-attempt evidence
- THEN verify exact identity/seals; refuse incomplete/mismatched evidence

### Requirement: External verification authority and data boundary
Beyond eligible bounded auto-review and verified standing $0 finish triggers, external/paid runs, retries, tunnels and automation SHALL need exact target, exposure, cost/credits and run-count authority.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel, auto-test or retry
- THEN refuse unapproved runs; serve authorized builds only, always tear down tunnels and exclude source, credentials, live data and account operations
#### Scenario: Publication and preview
- WHEN authorized push/preview can trigger external automation
- THEN check trigger authority, required local UI gates and separately approved pre-merge preview pause first

### Requirement: Exact candidate and bounded planning verification
Guards SHALL check ignored inputs and clean disposable exact-SHA gates. Share finite plan file/entry/byte/depth/output limits and verify safe custom artifacts for new identities at draft/freeze/review/readback/archive.
#### Scenario: Candidate context contamination
- WHEN unapproved ignored inputs exist or gate checkout/evidence SHA differs from candidate
- THEN reject until observed clean isolated exact-SHA run
#### Scenario: Inventory budget exceeded
- WHEN planning exceeds aggregate bounds or cannot be read safely in full
- THEN reject snapshot; no partial digest/planted fallback
#### Scenario: Intent-Driven artifact
- WHEN native custom schema emits safe regular artifact such as `adr/0001-decisions.md`
- THEN include it in matching draft/committed inventories, independent review, exact plan hashes and mode-bound approval
- AND later add/remove/edit/substitution invalidates identity; record-only archive keeps relative path/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN change contains `evidence/`, hidden paths besides root `.openspec.yaml`, aliases, symlinks or non-regular entries
- THEN exclude evidence/hidden paths from approval/exports; refuse unsafe included entries
- AND approved plans keep original inventory interpretation/digest

### Requirement: Evidence-backed delegated delivery
Delegation SHALL verify qualified pair, claim, settlement and handover before gates, exact-candidate and continuation checks. Only orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN operator resumes delegated change via `openspec-next`
- THEN resolve full change/workspace and forward original limits
- AND inspect never launches. Delivery selects eligible outcome/group from approval, authority, deps, budget and stops
#### Scenario: Continue in native order
- WHEN settled handover matches assignment and post-worker scope/invariants pass
- THEN run gates, own tasks/commits and get fresh independent read-only exact-candidate acceptance
- AND dependent Task-Guided groups wait for predecessor acceptance; same gates for approved Goal-First outcome
#### Scenario: Evidence or authority is missing
- WHEN custody, handover, review or gates are unproved, or restrictions/separate grants bar advancement
- THEN retain candidate/attempt and report stop predicate; start no dependents
- AND settlement grants no review/acceptance; no wider grants, inline substitutes or implied publication
#### Scenario: Exact candidate receives an in-scope finding
- WHEN verified evidence finds routine in-scope defect under held grant
- THEN spend retained cumulative group correction budget or tighter limit; rerun successor exact-SHA gates and independent review
- AND stop on missing records, exhausted budget, material drift or failed containment; never synthesize acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN reading published role config and supported routes
- THEN show exercised versions/clients/routes/roles and current packages; mark unqualified routes unsupported
- AND qualify live with bounded grant and independent supervisor; prove success and fail-closed behavior without publication

### Requirement: Native task completion admission
Adopting finish SHALL admit task child only after re-verifying exact parent's sealed zero-waiver result and sole allowed native edit. Retain review SHA and gated finish HEAD separately.
#### Scenario: Accepted checkbox transition
- WHEN finish HEAD has one admitted zero-waiver reviewed/gated parent; orchestrator ticks only accepted unchecked native tasks as lowercase `[x]`
- THEN verify only `tasks.md` changed, mode/other bytes match and approved digests agree
- AND require completed native tasks, promoted specs, clean disposable exact-head gate readback and separate child-SHA finish grant
- AND record reviewed parent, accepted child and task IDs; review stays parent-bound
#### Scenario: Unproved checkbox claim
- WHEN parent, review, waiver, task ID, status transition, mode, exact diff, digest, current spec or exact-head gates fail
- THEN deny admission; otherwise require standard exact-candidate review/gates outside exception

### Requirement: Bounded paid contained-review authorization
Eligible reviews SHALL check integrated-parent mode, phase, ceilings and pinned external host with durable accounting. Allow automatic/separate grants. New budgets use tokens or explicit unlimited; keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified integrated parent selects budget policy
- THEN enforce finite review/packet/applicable token caps or tighter grants in one durable change ledger across runs
#### Scenario: Concurrent or resumed automatic use
- WHEN proposing eligible automatic launch
- THEN verify review identity, phase, host hash and scope; serialize bounded accounting before contact and prevent replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN phase, pin, bound or accounting is unverified or exceeded
- THEN refuse launch. Only matching signed extensions raise eligible caps within integrated ceiling
#### Scenario: Single-run authority
- WHEN explicit admission, retry or inherited single-run policy applies
- THEN require exact separate budget/exposure authority. Review grants no execution, approval, finish or profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Optional external CLI/MCP harness SHALL check the exact candidate in a standalone detached clone before final review/PR push. Seal JSON `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN final review/protected publication begins for committed candidate with configured harness
- THEN bind cwd/scan target to clean standalone detached clone at that SHA; host verifies sealed schema, ID, SHA and verdict
- AND use verified results for final review/pre-push. Missing, invalid, stale or non-passing evidence blocks. Rerun on SHA change.
#### Scenario: Reject a linked or mismatched checkout
- WHEN proposed clone is linked, attached, dirty, aliases mutable source or has wrong SHA
- THEN refuse launch; no sealed pass if required identity/cleanliness fails on return
#### Scenario: Harness disabled
- WHEN no harness is configured
- THEN follow existing independent review/protected finish rules
#### Scenario: Configured check needs separate authority
- WHEN configured harness exposes data, incurs cost or triggers external automation
- THEN verify separate authority before launch; harness cannot replace independent review
#### Scenario: Repository-local harness example
- WHEN showing local harness and standing $0 trigger examples
- THEN show local Aikido/`aikido_deep_review`, generic detached-clone/result contracts and failing linked-worktree `git ls-files`
- AND portable skills exclude Aikido-specific adapters/dependencies

### Requirement: Operator workflow guidance
Publish current guide index. Visual walkthrough SHALL cover prompt authority, checkpoints, external settings, native schemas and protected closure.
#### Scenario: Current role and schema setup
- WHEN operator sets up a role or optional native schema
- THEN synced guides show effective settings, supported routes/limits, fixture/live evidence and decisions. Native inputs keep frozen identity/evidence checks
#### Scenario: Review and closeout text
- WHEN operator follows protected finish guidance
- THEN document exact-candidate pre-PR harness setup/evidence, Aikido/trigger examples and explicit issue closure after accepted integration/verified archive. Omit closure PR auto-close

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Keep non-review tuples/version policy. Direct-CLI binds client, model, optional effort, timeout, concurrency and trusted accounting.
#### Scenario: Resolve a supported explicit binding
- WHEN operator selects enabled role and supported values
- THEN deterministically bind approved settings to selected CLI/OpenSpec opener and verify effective binding. Non-AI harnesses use own settings
#### Scenario: Reject missing or unsupported role settings
- WHEN required setting is missing, ambiguous, overridden or unsupported
- THEN refuse dispatch and name failed predicate, with no global settings/adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL retain audited floors, optional inclusive ceilings, exact pins and explicit comparison opt-outs on applicable routes.
#### Scenario: Compare observed versions
- WHEN version comparison is enabled
- THEN accept matching version/range; retain identity/qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN version comparison is explicitly disabled
- THEN retain observed version/audit state; identity, effective settings and boundary failures still block

### Requirement: Moderated external host discovery and setup
Discovery SHALL be fast, read-only and redacted on supported desktops. Preview exact external paths/bytes/raw SHA-256; write only on matching confirmation.
#### Scenario: Discover installed or unavailable tools
- WHEN discovery inspects installed clients and OpenSpec
- THEN report paths, observed versions, options, missing tools and unknown facts
#### Scenario: Dry-run approved role choices before writing
- WHEN operator selects reviewer client, model, optional effort, timeout and packet concurrency
- THEN preview minimal host and requested role/opener outputs. Normal auth needs no relay, tier or cloned home
#### Scenario: Refuse conflicting or changed destinations
- WHEN confirmation is stale or destination is repo/live profile/unsafe/unapproved
- THEN refuse writes; preserve files/profiles/credentials. Infer/install nothing
#### Scenario: Report the observed Grok version
- WHEN trusted installed Grok emits recognized version
- THEN report version; retain legacy output support for Implementer identity
#### Scenario: Stage an explicit alternative reviewer
- WHEN operator chooses a supported reviewer
- THEN verify exact client/settings; report launch blockers without fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL preserve behavioral/security checks, isolated mutable fixtures and explicit HOME. Recovery test proves original supervisor settlement and single handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolated tests exercise launch, termination, original-attempt recovery and replay
- THEN distinguish live/exited launchers; original supervisor seals one late handover. Identical replay without `ESRCH` or false pass
#### Scenario: Isolated performance comparison
- WHEN seven slow suites run in isolated parallel/sharded fixtures
- THEN preserve assertions, aggregate failures and run each required test once
- AND time both on same documented runner class against ~8–12 s. Keep serial and record blocker if deterministic isolation fails

### Requirement: Operator-signed review cap extension
Host-retained operator-signed grants SHALL bind exact plan, change and ledger; prospectively extend only eligible caps within original integrated ceilings/scope. Keep pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- WHEN host verifies signature, grant ID/window, frozen plan/digest, change, execution grant, ledger ID and eligible cap
- THEN record once, apply prospectively within original ceilings and preserve accounting, uncertainty, restrictions and exact-candidate evidence
#### Scenario: Refuse invalid or competing extensions
- WHEN authority, identity, ledger binding or caps are invalid, stale, replayed, ambiguous or excessive
- THEN refuse increase, serialize competing claims, stop on unavailable budget and require retry authority

### Requirement: Direct contained review launch guidance
Published examples SHALL show standalone Node launch, exact bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN following documented candidate or approach launch
- THEN call `node …/review-candidate.mjs` with host permission checks; separate offline prep, live admission, replay and readback

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both full skills and Claude bundles, and keep prior pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate is verified
- THEN verify exported files, shared bytes, versions, links and runnable examples. Sync README, root/skill contracts, Claude/OpenSpec install, workflow, review config, backends, worker runtime, reviewer, runbook, tutorial
- AND keep this spec ≤63,488 UTF-8 bytes and archive intact; keep retired refs only for indispensable documented receipt fields
#### Scenario: Review governed by an existing plan parent
- WHEN original integrated parent pins earlier reviewer for planning, execution or finish
- THEN retain exact policy, pins, captures, zero-waiver checks and approved authority; default changes require adopting parent
- AND if migration breaks active admission/finish, verify and keep minimal exact field and document applicability. Mixed/unknown schemas cannot prove replay

### Requirement: Intent-first operator prompting guidance
Public tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN following proposal and local delivery
- THEN show 3–4 turns through protected finish and every authority stop, including separate approval/local grant
- AND explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit` and agent policy/SHA checks without pasting or lookup
#### Scenario: Briefs
- WHEN drafting a brief
- THEN put fail-closed fallback in goal; distinguish invariants/adaptable assumptions; prescribe only essential mechanisms
- AND separate plan/run acceptance, verify pins read-only before proposal and clarify eligibility/stops vs budgeted recovery
#### Scenario: Exceptions
- WHEN facing failure or handoff
- THEN show exceptions and Never Auto-Approves visuals covering exact approval, scope/safeguards, separate spend/external grants, protected publication and post-release profiles
- AND cover bounded fixes, evidenced escalation/resume, fresh sessions at settled phases or ~60% context and reload after authorized sync

### Requirement: Codex CLI approval ergonomics
Runbook SHALL link portable Codex CLI launch and approval troubleshooting in tutorial.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, `/status` for writable roots and sandbox approvals versus delivery authority
- AND prefer `apply_patch` and direct `review-candidate.mjs`; explain heredoc/redirect/compound-wrapper prefix mismatches
- AND show approved `gh auth status` rechecks for misleading workspace-write network failures before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL capture full gate bundle for one exact revision with concurrent isolated gates and sealed results/provenance.
#### Scenario: Capture independent gates
- WHEN authorized gates include tests, build, strict OpenSpec, issue-required metadata and configured Hermes v16
- THEN run gates in separate exact-revision snapshots; seal argv, revision, outputs and exit statuses
- AND require all required gates pass with verified isolation/snapshot integrity
#### Scenario: Incomplete or unsafe capture
- WHEN a gate fails, is omitted, interferes, or lacks revision/isolation proof
- THEN fail bundle, retain failure and use full sequential fallback if eligible

### Requirement: Verified checkbox-only gate inheritance
Direct task-child fast path SHALL require verified passing full-gate parent and proof of authorized checkbox-only completion.
#### Scenario: Proven task-only child
- WHEN exact direct parent passed full gates and task proof shows only eligible `tasks.md` ticks
- THEN run strict OpenSpec, issue-required metadata and task proof on exact child; keep parent bundle and both SHAs
- AND claim no child execution for skipped gates
#### Scenario: Any unproved edge
- WHEN child changes code, mode, another file or ineligible tasks, or parent evidence/proof is missing/stale
- THEN deny inheritance; require full exact-child bundle

### Requirement: Measured test-suite performance
The workflow SHALL measure test performance on comparable runners and preserve behavioral/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN profiling and optimizing the full suite
- THEN retain both full-suite wall/CPU times and five slowest suite times on same comparable runner
- AND require ≥50% wall/≥55% CPU reduction, ≤26 s wall/380 CPU-s on 32 cores and ≤58 s wall/240 CPU-s on four local cores (`taskset -c 0-3 npm test`); observe Actions 4-vCPU CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN refactoring repetitive subprocess tests, tombstones, historical archive assertions or literal version pins
- THEN keep behavioral/security checks, positive/negative real CLI smoke, active/archive metadata checks, synthetic promotion and export budgets
- AND require ≥baseline aggregate V8 line/branch/function coverage across scripts/skills, ≥90% lines for review-preflight.mjs, passing parallel/serial suites, reliable contention and local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery or independent review caches/batches Git reads
- THEN cache immutable full-OID object/tree/ancestry/attribute-free diff reads only by verified physical store after live env/canonical-root/topology/no-attribute checks. Refuse grafts, replace refs and alternates; keep live status

### Requirement: Bounded driver commands
Delivery SHALL provide deterministic machine-readable gate-capture, PR-watch and finish-preflight.
#### Scenario: Observe a PR
- WHEN watching a PR and HEAD
- THEN bound polling; report HEAD change, failure, completion or timeout. No publish/merge/retry
#### Scenario: Preflight and capture
- WHEN requesting finish preflight or gate capture
- THEN verify identity/authority, report gaps and preserve finish admission

### Requirement: Direct Driver and prospective policy
Separate Operator, Supervisor, Driver and independent Reviewer. New policy SHALL require verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN adopting parent authorizes direct work without exclusive worker mode
- THEN Driver owns bounded planning, code/tests/docs, tasks and Git; review stays independent/read-only
#### Scenario: Earlier plan
- WHEN approval used an earlier parent
- THEN retain original policy/authority

### Requirement: Bounded mechanical companions
Allow declared scoped-package mechanical edits only. Root AGENTS.md SHALL list wiki-delivery-sync version pins.
#### Scenario: Required companion
- WHEN scoped skill needs an allowed version/inventory update
- THEN preflight names exact assertion and matches values against old/new package metadata
#### Scenario: Unauthorized drift
- WHEN edit is unrelated or substantive outside scope
- THEN delivery stops for renewed authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packet/round guards (default two rounds); honor tighter limits and earlier ceilings.
#### Scenario: Tighter grant
- WHEN operator lowers a limit
- THEN apply it at launch and settlement
#### Scenario: Legacy frozen plan
- WHEN frozen under USD policy
- THEN replay pinned policy; no ledger conversion/reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL refuse unapproved ignored inputs and cap contributor planning files and bytes.
#### Scenario: Ignored dependency override
- WHEN guarded worktree has ignored override such as unauthorized `node_modules`
- THEN refuse verification.
#### Scenario: Approved generated output
- WHEN approved generated output passes safe-path checks
- THEN allow only approved generated output
#### Scenario: Oversized contributor inventory
- WHEN inventory exceeds bounds or cannot be read within them
- THEN refuse without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory is within bounds
- THEN preserve identity and coverage

### Requirement: OpenSpec delivery package headroom
OpenSpec Delivery SHALL ship ≤44 files, with scripts <46,000 bytes. Current delivery-wiki and integration specs SHALL each stay ≤36,000 bytes.
#### Scenario: Verify the refactored distribution
- WHEN verifying local candidate and affected delivery suites
- THEN size and inventory checks report zero alerts
- AND retain entrypoints, exit codes, fields and fail-closed checks
