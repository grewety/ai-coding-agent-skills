---
metadata_version: 1
artifact: spec
capability: openspec-integration
---
# openspec-integration Specification

## Purpose
Define OpenSpec integration rules for controlled delivery.

## Requirements

### Requirement: Explicit workflow authority
The package SHALL act only in adopted OpenSpec scope. Installation grants no authority. Forbid parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills or records exist
- THEN preserve them in place
- WHEN planning alone is authorized
- THEN withhold executor, task execution, Git publication and integration
- AND isolate scaffolding; follow plan-commit policy; verify separate run/publish grants
#### Scenario: Router chaining
- WHEN router chains workflows or opt-in Lifecycle Actions offer auto/suggest guidance
- THEN grant no Git, GitHub, ticket, spend or publication rights
- AND require ULID naming, charter-v1 review, frozen approval, Driver-only task/Git writes and separate finish
- AND stop dependent steps and identify missing skills
- AND route archive through `/openspec-delivery finish`; keep active until authorized

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided planning or immutable Goal-First contract. Review SHALL bind exact candidate.
#### Scenario: Changed task definition
- WHEN task or gate changes after Task-Guided approval
- THEN reject old digest
- AND only checkbox progress preserves it
#### Scenario: Changed candidate
- WHEN reviewed SHA changes
- THEN reject old review for new candidate
- AND finish may reuse review only with verified task-child, PR-fix or reviewed rebase lineage, successor gates and authority
- AND readiness names both SHAs and proof
#### Scenario: Changed Goal Contract
- WHEN approved outcome, scope, invariant, non-goal, gate or local authority changes
- THEN reject old approval for execution

### Requirement: Truthful integrated evidence
Post-merge receipt structure SHALL require exact-revision gate passes, candidate integration ancestry and conservative freshness.
#### Scenario: Independent clone
- WHEN required Git objects exist in another clone
- THEN validation needs no shared Git common directory
#### Scenario: Failed or stale verification
- WHEN gate failed or unverified product content changed afterward
- THEN reject receipt without repair or discard

### Requirement: Isolated package choice
Ship OpenSpec, orchestration and opt-in delivery-operations. Existing bundles SHALL gain no prerequisites, selections or activation. Do not add a second phase skill set.
#### Scenario: Complete package inventory
- WHEN built
- THEN ship complete ZIP/endpoint packages for openspec-delivery, openspec-next, git-commit-message, capability-wireframes, autonomous-implementation-review, release-train-supervisor and wiki-delivery-sync
- AND OpenSpec ZIP contains only byte-identical delivery, next, commit and wireframes
- AND autonomous-orchestration selects only autonomous-implementation-review; delivery-operations selects only its two operations skills, absent from existing bundles
- AND sync marketplace, metadata, packaging tests and current docs on bumps. Ship complete canonical packages at source versions

### Requirement: Documentation records are not the task authority
Issues and PRs SHALL document/review only, excluding spec authority, task state and admission locks. Independent changes MAY plan concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN specification lacks authority or connectivity for required issue
- THEN retain `github_issue: null` pending approval; create no PR or invented issue
#### Scenario: Overlapping specifications
- WHEN active changes edit the same capability spec
- THEN merge waits for explicit reconciliation

### Requirement: Risk-focused documentation issue
Where selected, authorized proposals SHALL use the risk template and create/reuse one verified issue before approval. No ISO/IEC 27001 claim. Installation/metadata migration grant no issue writes.
#### Scenario: Issue content and approval
- WHEN documenting or approving a proposal
- THEN record impact, authorization, request, blast radius, risk and authority; never copy `tasks.md`
- AND omit prospective review/merge/closure evidence; keep issues editable; bind approval to retained revisions

### Requirement: Change name is the identity
Paths, issues, PRs and evidence SHALL use the full change name. Mint `<slug>-<lowercase-ulid>` once. Keep `change/<full-name>` through review, preserve names and validate pre-minted IDs and collisions.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN mint the suffix once before scaffolding or reuse full name; ask on ambiguity; naming grants no writes
- AND verify the brief's pre-minted lowercase ULID and no active/archive conflict; reuse full ID for worktree, branch, change and proposal issue
#### Scenario: Lookup and citation
- WHEN resolving, citing or documenting a change
- THEN report name/path/branch read-only. Reject malformed input, repeated options and discovery symlinks
- AND cite full name and optional artifact role. Claim only actual archive lookups. Omit active/guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits the capability
- THEN stop for reconciliation regardless of name

### Requirement: Independent reviewer before merge
Merge or branch deletion SHALL require independent exact-candidate review and findings disposition. Finish may reuse it via independently verified task-child, PR-fix or reviewed rebase lineage.
#### Scenario: Implementer reviews itself
- WHEN only the implementer session can review
- THEN block merge/branch deletion
#### Scenario: Reviewed candidate rebase
- WHEN readiness evaluates rebased HEAD
- THEN require verified lineage, successor gates and authority
- AND readiness identifies both SHAs and the proof used
- AND failed proof requires ordinary exact-head review

### Requirement: Queryable identity metadata
Proposals, designs, tasks and current specs SHALL use versioned YAML frontmatter. Local validation independently enforces path-only delta identity with no frontmatter. Metadata SHALL stay in the plan digest and cover only identity/navigation. Exclude progress, approval and PR state.
#### Scenario: Identity and validation
- WHEN documentation issue is read back
- THEN proposal alone records full URL. Post-approval corrections need reapproval
- WHEN archiving artifacts
- THEN retain change identity and capability-only current specs. The same-files vault can query archive without another tracker
- WHEN metadata has duplicate keys, wrong types, unsupported fields, path conflicts or delta frontmatter
- THEN fail read-only validation; no repair/bypass

### Requirement: Short bounded delivery invocations
Adopters SHALL allow orchestrator setup, bootstrap, gates, task edits and previewed autonomous local commits within eligible approved outcomes or Task-Guided continuation. Operator limits SHALL persist and override defaults.
#### Scenario: Next approved local group
- WHEN operator invokes `/openspec-next` in verified current Task-Guided context
- THEN reconcile tasks, approval, dependencies and interruptions; advance one eligible unfinished group under inherited policy
- AND infer no approval, write nothing remotely and start no other change
#### Scenario: Inspect or restricted execution
- WHEN operator requests inspect-only or no commits
- THEN inspect read-only; preserve no-commit work without claiming clean candidate
- AND block ambiguous selection, missing approval or ownership conflicts
#### Scenario: Explicit terminal delivery
- WHEN operator invokes `/openspec-delivery finish <name>` under adopted policy
- THEN resume protected publication, integrated gates, factual receipt/archive, acceptance-bound issue closure and clean worktree retirement within candidate grant
- AND renewed review and gates for changed candidates; independently proved native task-child, PR-fix and reviewed rebase exceptions still need exact-head gates
- AND skip replay of merged implementation; branch deletion, bypass, release and new changes remain unauthorized
#### Scenario: Next approved local goal
- WHEN operator grants local Goal-First run for verified change
- THEN use local gates, fresh independent review and authorized previewed commit for approved outcome without mid-run task prompts
- AND stay in dedicated worktree within held restrictions/budgets

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL preview worktree create/reuse/lookup, same-change reconcile and retire read-only. Authorized orchestrator executes and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup has a captured clean collision-free base
- THEN preview exact outside-checkout worktree args without file/ref writes. Prepare before parallel scaffolding. Follow documented bootstrap
#### Scenario: Resume and retirement
- WHEN one verified registered dedicated worktree owns the branch
- THEN reuse and preserve dirty/interrupted work
- AND retire only at clean exact HEAD with reachable closure, ignored-file inspection and verified absence; no force; preserve refs and verify same-change ownership of each earlier worktree

### Requirement: Context-aware next steps
Non-terminal stops SHALL derive a Next-Step Footer from versioned status and retained observations. Offer one ready input or 2–4 choices without relaying policy.
#### Scenario: Inspect a checkpoint
- WHEN inspecting or stopping
- THEN report change, mode, branch, exact HEAD, frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unmet predicate, restrictions, invariants/drift, gaps and next action
- AND inspect/init stay read-only. Paid probes and profile updates need separate authority
#### Scenario: Resume in context
- WHEN boundary, context limit or wait needs new session
- THEN give self-contained change/state/worktree/records starter. Keep predecessor until successor verifies exact HEAD, digest, ownership, pane and grant
- AND rotate only at safe checkpoint with separate authority and original settlement proof
#### Scenario: Blocked route
- WHEN package/binding is absent/mismatched or phase blocked
- THEN report predicate, safe choice and evidence; exclude substitutes, launchers and profile edits

### Requirement: Restricted Git child environment
Evidence/workspace helpers SHALL forward only documented inherited allowlist values and reject even empty topology/command-config overrides before Git.
#### Scenario: Overrides and unrelated values
- WHEN refused override exists, including Windows case variants
- THEN fail before Git without reading value or continuing silently
- WHEN inherited values inject credentials or execution and are unrelated
- THEN neither reads nor forwards them; synthetic getters and real child-env tests prove it without credentials
#### Scenario: Platform-specific names
- WHEN resolving allowlisted names
- THEN Windows matches case-insensitively and rejects ambiguous aliases; Linux/macOS match case-sensitively. Simulation cannot prove native support.

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL forward present `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM` and `GIT_CONFIG_NOSYSTEM` as trusted selectors and leave absent selectors unset. Both helpers MUST NOT permit topology or command-config injection or call selection a sandbox.
#### Scenario: Fixture and default configuration
- WHEN fixtures select synthetic global/system config or disable it via documented selectors
- THEN forward values, even empty; never revert to host config
- WHEN selectors are absent
- THEN leave unset; executable paths, home/config locations and Git config remain trusted inputs

### Requirement: Preserved Git integrity controls
Hardening SHALL retain fixed replace-object/optional-lock settings, fsmonitor neutralization and topology, identity, ancestry, dirty-work checks. Refusal MUST NOT authorize repair, discard or redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with replace-object, optional-lock or locale controls
- THEN Git children receive `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0` and `LC_ALL=C`, with fsmonitor neutralized
- WHEN replace-ref/graft, topology, identity, ancestry or dirty-work checks fail
- THEN refuse and preserve work

### Requirement: Equivalent workspace path rejection
Workspace validation SHALL reject C0 controls and DEL; require absolute, normalized, canonical paths, symlink refusal and overlap checks.
#### Scenario: Control-character equivalence
- WHEN comparing all UTF-16 code units and representative multicharacter Unicode paths against original restriction
- THEN equivalently reject code <32 or 127; retain independent checks

### Requirement: Complete-package security acceptance
Hardening SHALL require safe community verdicts for all seven complete packages with unchanged trusted scanner and negative controls. Ban exclusions, suppression, bypass flags and prototype-only scans. Keep authorization bounds.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes but complete package is blocked
- THEN acceptance stays incomplete; retain failures
#### Scenario: Clarified authorization wording
- WHEN clarifying issue-authorization text flagged by scanner
- THEN require adoption and bounded issue writes; installation or planning alone grants no other effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting hardened candidate
- THEN verify complete inventory, affected versions/docs, native Linux/macOS/Windows, whole-package scans and independent exact-candidate review
- AND missing native evidence or open findings block completion; simulations/release claims cannot substitute

### Requirement: Bounded breaking-upgrade discovery
Planning SHALL allow bounded local probes of declared breaking dependency/runtime/CLI assumptions in disposable scratch/config before lock.
#### Scenario: Observe real behavior
- WHEN sources conflict or lack evidence
- THEN isolate credential-free HOME, USERPROFILE, XDG_CONFIG_HOME and caches; no source repo or installed-profile writes
- AND results inform planning only, with no execution acceptance or external authority

### Requirement: Structured preflight and delivery status
Delivery SHALL expose runnable preflight, policy, workspace reconcile, status and verified handover in deterministic JSON. Inspect changes no repo, profile, remote or worker state. Paid/write checks need separate authority and evidence.
#### Scenario: Read-only status
- WHEN inspecting via `--json`
- THEN report verified change, mode, state, candidateSha, planDigest, activeAttemptId, stopPredicate, contextHint and recommendedNextAction
- AND surface uncertainty; identical evidence yields identical output; recommendations never run automatically
#### Scenario: Startup and recovery
- WHEN read-only preflight or resume reconciliation
- THEN report P1–P8/readiness, verify integrated parent and skill identity, and flag uncertain candidates, ownership or unfinished attempts before dispatch. Fresh paid probes need separate grants.
#### Scenario: Sealed handover
- WHEN reading role handover or active-attempt evidence
- THEN verify exact identity/seals. Block incomplete or mismatched evidence

### Requirement: External verification authority and data boundary
Except eligible bounded auto-review and verified standing $0 finish triggers, external/paid runs, retries, tunnels and external automation SHALL require exact target, exposure, cost/credits and run-count authority.
#### Scenario: Tunnels and vendor defaults
- WHEN vendor requests tunnel, auto-test or retry
- THEN refuse unapproved runs; serve only authorized built artifacts, tear down tunnels on either outcome and exclude source, credentials, live data and account operations
#### Scenario: Publication and preview
- WHEN authorized push/preview can trigger external automation
- THEN check trigger authority first, including required local UI checks and separately approved pre-merge preview pause

### Requirement: Exact candidate and bounded planning verification
Guards SHALL check ignored inputs and require gates from a clean disposable exact-SHA checkout. Share finite plan file/entry/byte/depth/output limits. Verify safe applicable custom artifacts for new identities at draft, freeze, review, readback and archive.
#### Scenario: Candidate context contamination
- WHEN unapproved ignored inputs exist or gate checkout/evidence SHA differs from candidate
- THEN reject until a clean isolated exact-SHA run is observed
#### Scenario: Inventory budget exceeded
- WHEN planning exceeds aggregate bounds or cannot be read safely in full
- THEN reject snapshot with no partial digest or planted fallback
#### Scenario: Intent-Driven artifact
- WHEN native custom schema emits a safe regular change artifact such as `adr/0001-decisions.md`
- THEN draft/committed inventories agree and include it in independent review, exact plan hashes and mode-bound approval
- AND post-freeze addition, removal, edit or substitution invalidates identity; record-only archive retains relative path/bytes
#### Scenario: Excluded or unsafe inputs
- WHEN change contains `evidence/`, hidden paths besides root native `.openspec.yaml`, path aliases, symlinks or non-regular entries
- THEN exclude evidence/hidden paths from approval and exports; fail closed on unsafe included entries
- AND approved plans keep original inventory interpretation/digest

### Requirement: Evidence-backed delegated delivery
Delegated delivery SHALL verify qualified role pair, claim, settlement and handover before gates, exact-candidate and continuation checks. Only the orchestrator writes Git/native tasks.
#### Scenario: Next hands the request to delivery
- WHEN operator resumes delegated change via `openspec-next`
- THEN resolve full change/workspace and pass original limits to delivery
- AND inspect launches nothing; delivery alone selects eligible outcome/group from approved identity, authority, dependencies, budget and stops
#### Scenario: Continue in native order
- WHEN settled handover matches assignment and post-worker scope/invariants pass
- THEN run required gates, own task progress/commits and get fresh independent read-only exact-candidate acceptance
- AND start dependent Task-Guided groups only after predecessor acceptance; use the same gates for approved Goal-First outcome
#### Scenario: Evidence or authority is missing
- WHEN ownership is uncertain, handover fails, review is missing/stale, gate proof is invalid, or tighter restrictions/separate grants bar advancement
- THEN retain candidate/attempt and report stop predicate; start no dependents
- AND process completion confers no review/acceptance; do not widen grants, substitute inline writers or imply publication
#### Scenario: Exact candidate receives an in-scope finding
- WHEN verified evidence finds routine in-scope defect under held grant
- THEN spend retained cumulative group correction budget or tighter limit and rerun successor exact-SHA gates and independent review
- AND stop on missing records, spent budget, material drift or failed containment; never synthesize acceptance
#### Scenario: Advertise a runtime only after qualification
- WHEN reading published role config and supported routes
- THEN show exercised versions, clients, routes, roles and current package versions; mark unqualified routes unsupported
- AND qualify live with separate bounded grant and independent supervisor; prove success and fail-closed behavior without publication

### Requirement: Native task completion admission
Under verified adopting policy, protected finish SHALL admit task children only after re-verifying the exact parent's sealed zero-waiver result and child's sole allowed native task edit. Retain review SHA and gate finish HEAD separately.
#### Scenario: Accepted checkbox transition
- WHEN finish HEAD's sole parent is admitted, zero-waiver, reviewed and gated; orchestrator ticks previously unchecked accepted native tasks as lowercase `[x]`
- THEN the guard SHALL verify the change's `tasks.md` is the sole changed path, mode and other bytes match, and approved plan digests agree
- AND require complete native tasks, promoted specs, clean disposable exact-head gate readback and separate child-SHA finish grant
- AND record reviewed parent, accepted child and task IDs. Keep review bound to parent
#### Scenario: Unproved checkbox claim
- WHEN parent, review, waiver, task ID, status transition, mode, exact diff, digest, current spec or exact-head gates fail
- THEN deny admission. Outside this exception require standard exact-candidate review/gates

### Requirement: Bounded paid contained-review authorization
Eligible independent reviews SHALL check integrated-parent mode, phase, ceilings and pinned external host with durable accounting. Allow automatic or separately granted runs. New budgets use tokens or explicit unlimited. Keep frozen pins.
#### Scenario: Default mode and configured ceilings
- WHEN verified integrated parent selects budget policy
- THEN enforce finite review/packet/applicable token caps or tighter grants in durable change ledger across all runs
#### Scenario: Concurrent or resumed automatic use
- WHEN proposing eligible automatic launch
- THEN verify exact review identity, phase, host hash and scope; serialize bounded accounting before contact and prevent replay/over-allocation
#### Scenario: Missing or exceeded automatic bounds
- WHEN phase, pin, bound or accounting is unverified or exceeded
- THEN refuse launch; only matching signed extensions raise eligible caps within integrated ceiling
#### Scenario: Single-run authority
- WHEN explicit admission, retry or inherited single-run policy applies
- THEN require separate exact budget/exposure authority; review grants no approval, execution, finish or profile writes

### Requirement: Optional candidate-bound local pre-PR harness
Delivery SHALL support an optional declarative CLI/MCP harness in external host config. Before final review and PR push, the configured harness SHALL check the exact committed candidate in a standalone detached clone and seal `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings`, `observedAt` in JSON.
#### Scenario: Configured harness for the committed SHA
- WHEN final review/protected publication begins for a committed candidate with a local harness
- THEN bind authorized cwd and scan target to one clean standalone detached clone at that SHA. Host verifies sealed schema, configured ID, SHA and verdict
- AND final review and pre-push use verified results. Missing, invalid, stale or non-passing evidence blocks progress. Rerun on SHA change.
#### Scenario: Reject a linked or mismatched checkout
- WHEN proposed clone is linked, attached, dirty, aliases mutable source or has wrong SHA
- THEN refuse CLI/MCP launch; if required identity or cleanliness fails on return, seal no pass
#### Scenario: Harness disabled
- WHEN no harness is configured
- THEN proceed under existing independent review and protected finish rules
#### Scenario: Configured check needs separate authority
- WHEN configured harness exposes data, incurs cost or triggers external automation
- THEN verify applicable separate authority before activation; harness cannot replace independent review
#### Scenario: Repository-local harness example
- WHEN showing local harness and standing $0 trigger examples
- THEN show local Aikido and `aikido_deep_review` with generic detached clone/result contracts and linked-worktree `git ls-files` failure
- AND portable skills exclude Aikido-specific adapters/dependencies

### Requirement: Operator workflow guidance
Publish a current guide index. The visual walkthrough SHALL cover prompt authority, checkpoints, external settings, native schemas and protected closure.
#### Scenario: Current role and schema setup
- WHEN operator sets up a role or optional native schema
- THEN synced guides show effective settings, supported routes/limits, fixture/live evidence and operator decisions; native inputs keep frozen identity/evidence checks
#### Scenario: Review and closeout text
- WHEN operator follows protected finish guidance
- THEN show optional exact-candidate pre-PR harness setup/evidence, local Aikido/trigger examples and explicit issue closure after accepted integration and verified archive. Omit auto-close in closure PR template

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Retain non-review tuples/version policy. Direct-CLI binds client, model, optional effort, timeout, concurrency and trusted accounting.
#### Scenario: Resolve a supported explicit binding
- WHEN operator selects enabled role and supported values
- THEN deterministically map approved settings to selected CLI/OpenSpec opener and verify effective binding; non-AI harnesses use only their own settings
#### Scenario: Reject missing or unsupported role settings
- WHEN required setting is missing, ambiguous, overridden or unsupported
- THEN refuse dispatch and name failed predicate; no global settings or adapter fallback

### Requirement: Flexible audited runtime version policy
Role config SHALL retain audited floors, optional inclusive ceilings, exact pins and explicit version-comparison opt-outs on applicable routes.
#### Scenario: Compare observed versions
- WHEN version comparison is enabled
- THEN accept configured version/range; reject mismatches; keep runtime identity and qualification checks
#### Scenario: Audit an explicit opt-out
- WHEN version comparison is explicitly disabled
- THEN retain observed version/audit state; identity, effective settings and boundary failures still block

### Requirement: Moderated external host discovery and setup
Discovery SHALL be fast, read-only and redacted on supported desktops. Preview exact external paths/bytes/raw SHA-256. Write only on matching confirmation.
#### Scenario: Discover installed or unavailable tools
- WHEN discovery inspects installed clients and OpenSpec
- THEN report paths, observed versions and options. Mark missing tools and unknown facts.
#### Scenario: Dry-run approved role choices before writing
- WHEN operator selects reviewer client, model, optional effort, timeout and packet concurrency
- THEN preview minimal host settings and requested role/opener outputs. Normal auth needs no relay, tier or cloned home
#### Scenario: Refuse conflicting or changed destinations
- WHEN stale confirmation, repository/live-profile write, or unsafe/unapproved destination
- THEN refuse writes and preserve files/profiles/credentials. Discovery/setup infer and install nothing
#### Scenario: Report the observed Grok version
- WHEN trusted installed Grok emits recognized version
- THEN report version; retain legacy output support for Implementer identity
#### Scenario: Stage an explicit alternative reviewer
- WHEN operator chooses a supported reviewer
- THEN verify exact client and effective settings. Surface launch blockers without fallback

### Requirement: Deterministic isolated distribution verification
Local/CI gates SHALL keep equivalent behavioral/security checks, isolated mutable fixtures and explicit fixture HOME. Recovery test proves the original supervisor settles and publishes one handover after launcher death.
#### Scenario: Recovery under repeated execution
- WHEN isolated tests exercise launcher start, termination, original-attempt recovery and replay
- THEN distinguish live/exited launchers. Same supervisor seals one late handover. Replay is identical without `ESRCH` or false pass
#### Scenario: Isolated performance comparison
- WHEN seven slow suites run in isolated parallel/sharded fixtures
- THEN preserve equivalent assertions, aggregate failures and complete each required test once
- AND time both on same documented runner class against ~8–12 s. Keep affected scheduling serial if deterministic isolation fails and record blocker

### Requirement: Operator-signed review cap extension
Host-retained operator-signed grants SHALL bind exact approved plan, change and ledger and extend only eligible review/token caps prospectively within original integrated ceilings and retained scope. Preserve pinned USD interpretation.
#### Scenario: Extend a partially consumed cap
- WHEN host verifies signature, grant ID/window, frozen plan/digest, change, execution grant, ledger ID and eligible cap
- THEN record once, apply prospectively within original integrated ceilings and retain earlier accounting, uncertainty, restrictions and exact-candidate evidence
#### Scenario: Refuse invalid or competing extensions
- WHEN authority, identity, ledger binding or caps are invalid, stale, replayed, ambiguous or excessive
- THEN refuse increase; serialize competing claims; stop on unavailable budget; retries need authority

### Requirement: Direct contained review launch guidance
Published examples SHALL show standalone Node launch, exact bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN following documented candidate or approach launch
- THEN call `node …/review-candidate.mjs` directly with host permission checks. Separate offline prep, live admission, replay and readback

### Requirement: Synchronized Direct-CLI review distribution
The workflow SHALL default to one Direct-CLI route, sync setup/docs across both complete skills and Claude bundles and keep prior pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate is verified
- THEN verify advertised files, shared-script parity, version bumps, links and runnable examples. Sync README, root/skill contracts, Claude/OpenSpec install, workflow, review config, backends, worker runtime, reviewer, runbook and tutorial.
- AND cap this spec at 63,488 UTF-8 bytes, keep archive tree intact and remove retired refs except indispensable documented receipt fields
#### Scenario: Review governed by an existing plan parent
- WHEN original integrated parent pins earlier reviewer for planning, execution or finish
- THEN keep exact policy, pins, captures, zero-waiver checks and approved authority. Default changes require adopting parent
- AND if migration breaks active admission/finish, verify and keep exact minimal field and document applicability. Mixed/unknown schemas cannot prove replay

### Requirement: Intent-first operator prompting guidance
Public tutorial SHALL teach intent-first prompts, bounded goals/briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN following proposal and local delivery
- THEN show 3–4 typical turns through protected finish and every authority stop, including separate approval/local grant
- AND explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit` and agent policy/SHA checks without pasting or lookup
#### Scenario: Briefs
- WHEN drafting a brief
- THEN put fail-closed fallback in goal; distinguish invariants/adaptable assumptions; prescribe only essential mechanisms
- AND separate plan/execution acceptance; verify pins read-only before proposal; clarify mode eligibility and stops versus budgeted recovery
#### Scenario: Exceptions
- WHEN facing failure or handoff
- THEN show visuals with exceptions and Never Auto-Approves for exact approval, scope/safeguards, separate spend/external grants, protected publication and post-release profiles
- AND cover bounded fixes, evidenced escalation/resume, fresh sessions at settled phases or ~60% context and fresh loading after authorized sync

### Requirement: Codex CLI approval ergonomics
The runbook SHALL link to portable Codex CLI launch and approval troubleshooting in tutorial.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, `/status` for writable roots and sandbox approvals versus delivery authority
- AND prefer `apply_patch` and direct `review-candidate.mjs`; explain prefix mismatches from heredocs, redirects and compound wrappers
- AND show approved rechecks of misleading `gh auth status` failures under network-blocked workspace-write before auth changes

### Requirement: Isolated parallel gate capture
Delivery SHALL capture the full declared bundle for one exact revision, running independent concurrent isolated gates and sealing results/provenance.
#### Scenario: Capture independent gates
- WHEN authorized gates include tests, build, strict OpenSpec, issue-required metadata and configured Hermes v16
- THEN run each gate at exact revision in its own snapshot; seal commands, revision, outputs and exit statuses
- AND accept only if all required gates pass and isolation/snapshot integrity are verified
#### Scenario: Incomplete or unsafe capture
- WHEN a gate fails, is omitted, interferes, lacks revision binding or has unproved isolation
- THEN fail the bundle, retain failure and use full sequential fallback if eligible

### Requirement: Verified checkbox-only gate inheritance
Delivery SHALL allow direct task-child fast path only with verified passing full-gate parent and proof that the sole change is authorized native task checkbox completion.
#### Scenario: Proven task-only child
- WHEN exact direct parent passed full gates and task proof shows only eligible `tasks.md` ticks
- THEN run strict OpenSpec, issue-required metadata and task-completion proof on exact child. Keep parent bundle and both SHAs
- AND claim no child execution for skipped gates
#### Scenario: Any unproved edge
- WHEN child changes code, mode, another file or ineligible tasks, or parent evidence/proof is missing/stale
- THEN deny inheritance; require full exact-child bundle

### Requirement: Measured test-suite performance
The project SHALL measure test performance on comparable runners and preserve behavioral/security coverage in equivalent refactors.
#### Scenario: Performance acceptance
- WHEN profiling and optimizing the full suite
- THEN retain both full-suite wall/CPU times and five slowest suites' times on the same comparable runner
- AND require ≥50% wall/≥55% CPU reduction, ≤26 s wall/380 CPU-s on 32-core baseline, ≤58 s wall/240 CPU-s with local four-core affinity (`taskset -c 0-3 npm test`); observe GitHub Actions 4-vCPU CI at finish
#### Scenario: Equivalent coverage and hygiene
- WHEN refactoring repetitive subprocess tests, tombstones, historical archive assertions or literal version pins
- THEN retain equivalent behavioral/security checks, positive/negative real-process CLI smoke, active/archive metadata checks, synthetic promotion and export budgets
- AND require baseline aggregate V8 line/branch/function coverage or better across scripts and skills, ≥90% lines for review-preflight.mjs, passing parallel/serial suites, reliable contention tests and local-update cleanup
#### Scenario: Immutable Git read optimization
- WHEN delivery or independent review caches/batches Git reads
- THEN cache only immutable full-OID object/tree/ancestry/attribute-free diff reads by verified physical store after live env, canonical-root, topology and attribute-absence checks. Reject grafts, replace refs and alternates. Keep live status checks

### Requirement: Bounded driver commands
Delivery SHALL provide deterministic machine-readable gate-capture, PR-watch and finish-preflight.
#### Scenario: Observe a PR
- WHEN watching a PR and HEAD
- THEN bound polling and report changed HEAD, failure, completion or timeout; grant no publish, merge or retry
#### Scenario: Preflight and capture
- WHEN requesting finish preflight or gate capture
- THEN verify identity/authority, report gaps and preserve finish admission

### Requirement: Direct Driver and prospective policy
The system SHALL separate Operator, Supervisor, Driver and independent Reviewer. New policy requires a verified integrated parent.
#### Scenario: Direct work under adopting parent
- WHEN adopting parent authorizes direct work without exclusive worker mode
- THEN Driver owns bounded planning, code, tests, docs, tasks and Git; review stays independent/read-only
#### Scenario: Earlier plan
- WHEN approval used an earlier parent
- THEN retain original policy/authority

### Requirement: Bounded mechanical companions
Allow only declared scoped-package mechanical edits. Root AGENTS.md SHALL list wiki-delivery-sync version-pin companions.
#### Scenario: Required companion
- WHEN a scoped skill needs an allowlisted version or inventory update
- THEN preflight names the exact assertion and checks old/new values against package metadata
#### Scenario: Unauthorized drift
- WHEN an edit is unrelated or substantive outside scope
- THEN delivery stops for renewed authority

### Requirement: Prospective review budget defaults
Adopters SHALL declare token/unlimited budgets and finite packet/round guards (default two rounds); honor tighter limits and earlier ceilings.
#### Scenario: Tighter grant
- WHEN operator sets a lower limit
- THEN use lower limit for every launch and settlement
#### Scenario: Legacy frozen plan
- WHEN frozen under USD policy
- THEN replay pinned policy without ledger conversion or reset

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL refuse unapproved ignored inputs and cap contributor planning files and bytes.
#### Scenario: Ignored dependency override
- WHEN guarded worktree has unapproved ignored override (e.g. `node_modules`)
- THEN refuse verification.
#### Scenario: Approved generated output
- WHEN approved generated output passes safe-path checks
- THEN allow it without admitting other ignored inputs
#### Scenario: Oversized contributor inventory
- WHEN inventory exceeds count/byte limits or fails bounded read
- THEN fail closed without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory is within bounds
- THEN existing identity and coverage semantics apply.

### Requirement: OpenSpec delivery package headroom
The OpenSpec delivery package SHALL ship at most 49 files. The delivery CLI, protected finish, and finish readiness scripts SHALL each be smaller than 48,000 bytes, and package scripts SHALL remain below the 49,500-byte warning threshold.

#### Scenario: Verify the refactored distribution
- WHEN the local candidate and the affected delivery suites are verified
- THEN the size and inventory checks pass with no delivery script byte warnings
- AND existing entrypoints, exit codes, output schemas, and fail-closed checks retain their behavior
