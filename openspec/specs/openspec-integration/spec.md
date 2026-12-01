---
metadata_version: 1
artifact: spec
capability: openspec-integration
---
# openspec-integration Specification

## Purpose
Defines the OpenSpec integration contract for controlled delivery.

## Requirements

### Requirement: Explicit workflow authority
The package SHALL act only for adopted OpenSpec scope, never infer authority from installation or create another CAP/CHG tracker.
#### Scenario: Planning and delivery boundaries
- WHEN a project retains old skills or records
- THEN do not transfer or rewrite them
- WHEN planning only is approved
- THEN do not authorize executor, Git publication, integration or task execution
- AND authorized proposal scaffolding first prepares an isolated workspace; plan-only commits follow selected policy
- AND check separate authority for implementation and publication

### Requirement: Immutable review identity
Approval SHALL bind committed Task-Guided planning or an immutable Goal-First contract; review SHALL bind the exact candidate in both modes. Finish admission SHALL use a scoped verified task-completion or post-review PR-fix lineage proof when applicable.
#### Scenario: Changed task definition
- WHEN a task or gate changes after Task-Guided plan approval
- THEN the previous plan digest is rejected
- AND only task-checkbox progress changes preserve that digest
#### Scenario: Changed candidate
- WHEN the candidate SHA changes after review
- THEN the previous review cannot satisfy the new SHA's candidate gate
- AND finish admission can retain the original review and SHA only with independent Native task completion admission, Verified post-review PR-fix lineage, or Reviewed candidate rebase proof, as applicable; retain the reviewed SHA and bind successor gates and finish authority to the new SHA
#### Scenario: Changed Goal Contract
- WHEN an approved goal outcome, allowed scope, hard invariant, non-goal, acceptance gate, or local authority boundary changes
- THEN the previous approval cannot admit execution against the changed contract

### Requirement: Truthful integrated evidence
The guard SHALL require successful exact-revision gate evidence, candidate integration
ancestry and conservative freshness before accepting a post-merge receipt structurally.
#### Scenario: Independent clone
- WHEN the required Git objects are present in another clone
- THEN evidence validation does not require a shared Git common directory
#### Scenario: Failed or stale verification
- WHEN a gate failed or unverified product content changed after verification
- THEN receipt validation fails without repairing or discarding work

### Requirement: Isolated package choice
The distribution SHALL ship OpenSpec, orchestration and opt-in delivery-operations without adding prerequisites, selections or activation to existing bundles or a second phase skill set.
#### Scenario: Complete package inventory
- WHEN built
- THEN publish complete ZIPs and endpoint packages for openspec-delivery, openspec-next, git-commit-message, capability-wireframes, autonomous-implementation-review, release-train-supervisor and wiki-delivery-sync
- AND the OpenSpec ZIP contains only byte-identical delivery, next, commit and wireframe packages
- AND autonomous-orchestration selects only autonomous-implementation-review; delivery-operations selects only its two operations skills, absent from existing bundles
- AND version bumps synchronize marketplace, metadata, packaging tests and current docs, with complete canonical packages at source versions

### Requirement: Documentation records are not the task authority
GitHub issues and PRs SHALL document and review, not serve as specification authority, task list or admission lock. Independent changes MAY be specified concurrently.
#### Scenario: Offline or unauthorized issue creation
- WHEN specification lacks authority or connectivity for its required issue
- THEN retain `github_issue: null` pending plan approval; do not create a PR or fabricate an issue
#### Scenario: Overlapping specifications
- WHEN active changes modify the same capability spec
- THEN merge waits for explicit reconciliation

### Requirement: Risk-focused documentation issue
Where selected, an authorized proposal SHALL create or reuse one verified issue before approval, use the risk-focused template and not claim ISO/IEC 27001 conformity. Installation and metadata migration grant no issue-write authority.
#### Scenario: Issue content and approval
- WHEN documenting or approving a proposal
- THEN record impact and authorization, request, blast radius, risk and authority without copying `tasks.md`
- AND exclude prospective review, merge and closure evidence; keep the issue editable and bind approval to retained revisions

### Requirement: Change name is the identity
The full name SHALL identify paths, issues, PRs and evidence. Generate `<slug>-<lowercase-ulid>` once, use `change/<full-name>` through review, preserve existing names and validate pre-minted identities and conflicts.
#### Scenario: Proposal or resume
- WHEN naming or resuming a change
- THEN generate a slug suffix once before scaffolding or reuse the full name; naming grants no writes, and ask on ambiguity
- AND validate a verified brief's pre-minted lowercase ULID and absence of active or archived conflicts; reuse it for worktree, branch, change and proposal issue without another suffix
#### Scenario: Lookup and citation
- WHEN resolving, citing or documenting a change
- THEN report name, path and branch read-only; reject malformed inputs, repeated options and discovery symlinks
- AND cite the full name and optional artifact role, claim archive lookup only if performed, and avoid active or guessed archive links
#### Scenario: Second clone
- WHEN another checkout edits the capability
- THEN stop for reconciliation regardless of name

### Requirement: Independent reviewer before merge
A PR SHALL require independent review with dispositioned findings for the exact candidate SHA before merge or branch deletion. Finish admission using a prior reviewed SHA SHALL verify the Native task completion admission or Verified post-review PR-fix lineage requirements, as applicable.
#### Scenario: Implementer reviews itself
- WHEN the only available reviewer is the session that implemented the candidate
- THEN merge and branch deletion stop

### Requirement: Queryable identity metadata
Proposals, designs, tasks and current specs SHALL use versioned YAML frontmatter. Delta specs use path-derived identity without frontmatter, enforced locally independently of upstream validation. Metadata SHALL describe identity and navigation, not progress, approval or PR state, and remain in the plan digest.
#### Scenario: Identity and validation
- WHEN the documentation issue is read back
- THEN record its full URL only on the proposal; correction after approval requires reapproval
- WHEN artifacts are archived
- THEN retain change identity; current specs carry only capability identity, and a same-files vault can query the new location without another tracker
- WHEN metadata has duplicate keys, wrong types, unsupported fields, path-inconsistent identity or delta frontmatter
- THEN fail read-only validation without repair or bypass

### Requirement: Short bounded delivery invocations
Adopters SHALL let the orchestrator perform workspace setup, bootstrap, verification, task updates and previewed autonomous local commits within an eligible approved outcome or applicable Task-Guided continuation boundary. Operator restrictions SHALL override defaults and remain effective on continuation.
#### Scenario: Next approved local group
- WHEN the operator sends `/openspec-next` in verified current-change context for Task-Guided delivery
- THEN the orchestrator resolves actual tasks, approval, dependencies and interrupted work and advances one eligible unfinished group within the inherited continuation policy
- AND it does not infer plan approval, perform remote writes or start another change
#### Scenario: Inspect or restricted execution
- WHEN the operator requests inspect-only assessment or excludes commits
- THEN inspect performs no mutations and a no-commit execution preserves its uncommitted boundary without claiming a clean candidate
- AND ambiguous selection, missing approval or conflicting ownership blocks execution
#### Scenario: Explicit terminal delivery
- WHEN the operator sends `/openspec-delivery finish <name>` under the adopted contract
- THEN the orchestrator resumes that candidate's protected publication, integrated verification, factual receipt/archive closure, acceptance-bound issue closure and clean-worktree retirement within the named grant
- AND changed candidates require renewed gates and review except for independently proved native task-completion admission, PR-fix lineage or reviewed candidate rebase proof; each requires renewed exact-head gates
- AND already merged implementation is not replayed, and branch deletion, bypass, release or another change remains unauthorized
#### Scenario: Next approved local goal
- WHEN the operator grants a local Goal-First run for the verified current change
- THEN the orchestrator advances the approved outcome through local verification, fresh independent review, and an authorized previewed local commit without mid-run task-keeping prompts
- AND the run stays in the same dedicated worktree and within held restrictions and budgets

### Requirement: Recoverable isolated workspace lifecycle
Delivery SHALL provide read-only creation, reuse, location, same-change inventory reconciliation and retirement previews; the authorized orchestrator executes and reads back.
#### Scenario: Automatic workspace preparation
- WHEN setup has a captured clean base without collisions
- THEN emit exact worktree arguments outside checkouts without writing files or refs; prepare before parallel proposal scaffolding and use the documented bootstrap recipe
#### Scenario: Resume and retirement
- WHEN the branch has one verified registered dedicated worktree
- THEN reuse it, preserving dirty or interrupted work
- AND removal requires a clean exact head, reachable closure evidence, ignored-file inspection, no force and verified absence; preserve branch refs and reconcile earlier worktrees individually against same-change ownership evidence

### Requirement: Context-aware next steps
Non-terminal stops SHALL use versioned status and retained observations for a compact Next-Step Footer offering one ready input or two to four genuine choices, without policy relay.
#### Scenario: Inspect a checkpoint
- WHEN inspecting or stopping
- THEN report change, mode, branch, exact HEAD, frozen digest, attempt/checkpoint/handoff, PR/checks, P1–P8, first unresolved predicate, restrictions, invariants/drift, missing evidence and next action
- AND keep inspect/init read-only; paid probes and profile updates need separate authority
#### Scenario: Resume in context
- WHEN a boundary, context limit or wait needs a new session
- THEN offer a self-contained starter with change, state, scoped worktree and records; retain the predecessor until the successor confirms exact HEAD, digest, ownership, pane and grant
- AND rotate only at a safe checkpoint with separate authority and original settlement checks
#### Scenario: Blocked route
- WHEN a package or binding is absent or mismatched, or the phase is blocked
- THEN report predicate, safe choice and evidence; exclude substitutes, launchers and profile edits

### Requirement: Restricted Git child environment
Evidence and workspace helpers SHALL forward only documented allowlisted inherited values and refuse topology and command-config injection overrides, including empty values, before Git.
#### Scenario: Overrides and unrelated values
- WHEN a refused Git override is present, including Windows case variants
- THEN fail before Git without reading its value or silently continuing
- WHEN unrelated credential or execution-injection values are inherited
- THEN neither helper reads or forwards them; synthetic getter and actual child-environment tests prove this without real credentials
#### Scenario: Platform-specific names
- WHEN resolving allowlisted names
- THEN Windows matching is case-insensitive and rejects ambiguous aliases; Linux and macOS matching is case-sensitive. Simulated Windows matching alone does not prove native support

### Requirement: Explicit Git configuration compatibility
Both helpers SHALL preserve present `GIT_CONFIG_GLOBAL`, `GIT_CONFIG_SYSTEM` and `GIT_CONFIG_NOSYSTEM` as trusted selectors; absent selectors stay absent. Selection MUST NOT allow topology or command-config injection or be called a sandbox.
#### Scenario: Fixture and default configuration
- WHEN fixtures select synthetic global/system config or disable it with documented selectors
- THEN preserve values, including empty ones, for Git instead of reverting to host config
- WHEN selectors are absent
- THEN leave them absent; executable paths, home/config locations and Git configuration remain explicit trust inputs

### Requirement: Preserved Git integrity controls
Hardening SHALL preserve fixed replacement-object and optional-lock controls, fsmonitor neutralization, and topology, identity, ancestry and dirty-work protections. Refusal MUST NOT authorize repair, discard or redirection.
#### Scenario: Conflicting controls or integrity failure
- WHEN inherited values conflict with replacement-object, optional-lock or locale controls
- THEN Git children receive `GIT_NO_REPLACE_OBJECTS=1`, `GIT_OPTIONAL_LOCKS=0` and `LC_ALL=C`, with fsmonitor neutralized
- WHEN replacement-ref/graft, topology, identity, ancestry or dirty-work checks fail
- THEN refuse while preserving work

### Requirement: Equivalent workspace path rejection
Workspace validation SHALL reject C0 controls and DEL without weakening the restriction. Absolute, normalized and canonical paths, symlink refusal and overlap checks remain required.
#### Scenario: Control-character equivalence
- WHEN comparing every UTF-16 code unit and representative multicharacter Unicode paths to the original restriction
- THEN reject codes below 32 or equal to 127 equivalently; other validation failures remain independent

### Requirement: Complete-package security acceptance
Hardening acceptance SHALL require safe community verdicts for all seven complete packages with the unchanged trusted scanner and negative controls, without exclusions, suppressed findings, bypass flags or prototype-only scans. Authorization wording SHALL preserve side-effect boundaries.
#### Scenario: Safe prototype but blocked distribution
- WHEN a prototype is safe but a complete package is blocked
- THEN acceptance remains incomplete; retain past failures
#### Scenario: Clarified authorization wording
- WHEN clarifying scanner-flagged issue-authorization prose
- THEN require project adoption and bounded issue-write authority; installation or planning alone grants no other side effects
#### Scenario: Candidate acceptance evidence
- WHEN presenting a hardened candidate
- THEN verify complete inventory, affected versions/docs, native Linux/macOS/Windows results, full-package scanner output and independent exact-candidate review
- AND missing native evidence or unresolved findings block completion; simulations and release claims cannot replace them

### Requirement: Bounded breaking-upgrade discovery
Planning SHALL allow bounded empirical verification in disposable scratch of declared breaking dependency, runtime and CLI assumptions before contract lock, within local planning authority and disposable configuration.
#### Scenario: Observe real behavior
- WHEN static sources disagree or are incomplete about a breaking upgrade
- THEN an authorized bounded probe uses isolated scratch home, configuration and caches, with no repository or installed-profile writes
- AND observations inform planning and cannot satisfy execution acceptance or grant external action

### Requirement: Structured preflight and delivery status
Delivery SHALL provide runnable preflight, policy, workspace reconciliation, status and verified handover commands with deterministic JSON. Read-only inspection SHALL preserve repository, profile, remote and worker state; paid or write-dependent checks remain pending without separate authority and evidence.
#### Scenario: Read-only status
- WHEN inspecting with `--json`
- THEN report change, mode, state, candidateSha, planDigest, activeAttemptId, stopPredicate, contextHint and recommendedNextAction from verified observations
- AND report uncertain evidence; identical observations yield identical output and recommendations never execute automatically
#### Scenario: Startup and recovery
- WHEN invoking read-only preflight or reconciling resumed work
- THEN report P1–P8 and readiness, validate integrated-parent and skill identity, and report candidate, ownership or unfinished-attempt uncertainties before dispatch; fresh paid probes need separate grants
#### Scenario: Sealed handover
- WHEN reading role handover or active-attempt evidence
- THEN verify exact identity and sealed files; block incomplete or mismatched evidence

### Requirement: External verification authority and data boundary
Delivery SHALL require exact authority for external or paid runs, retries, tunnels and external automation. Only eligible bounded automatic review and verified standing zero-cost finish triggers are exceptions. Authority SHALL bind target, exposure, cost or credits and run count.
#### Scenario: Tunnels and vendor defaults
- WHEN a vendor asks for a tunnel, auto-test or retry
- THEN refuse an unapproved run. Serve only an authorized built artifact and tear down its tunnel after either outcome. Source, credentials, live data and account operations stay outside that exposure.
#### Scenario: Publication and preview
- WHEN an authorized push or preview can trigger external automation
- THEN inspect trigger authority before activation, including any required local-only UI checks and separately approved pre-merge preview pause.

### Requirement: Exact candidate and bounded planning verification
Candidate guards SHALL include ignored content in cleanliness checks and require gate evidence from a clean disposable checkout at the exact candidate SHA. Planning inventory callers SHALL share finite file, entry, byte, depth and output budgets. For new identities the verified inventory SHALL cover safe applicable custom schema artifacts through drafting, freeze, review, readback and archive.
#### Scenario: Candidate context contamination
- WHEN a candidate workspace contains unapproved ignored inputs or the gate checkout or evidence SHA differs from the candidate
- THEN candidate verification refuses admission until an isolated clean exact-SHA run is observed
#### Scenario: Inventory budget exceeded
- WHEN a planning tree exceeds any aggregate inventory limit or cannot be completely and safely read
- THEN the guard refuses the snapshot without accepting a partial digest or planting a fallback
#### Scenario: Intent-Driven artifact
- WHEN a native custom schema produces a safe regular planning artifact such as `adr/0001-decisions.md` under the change directory
- THEN draft and committed inventories agree on its coverage and include it in independent review, exact planning hashes and mode-bound approval
- AND adding, dropping, changing or substituting that artifact after freeze invalidates identity, and record-only archive preserves its relative location and bytes
#### Scenario: Excluded or unsafe inputs
- WHEN a change contains `evidence/`, hidden paths other than native root `.openspec.yaml`, path aliases, symlinks or non-regular entries
- THEN evidence and excluded hidden paths stay outside approval and provider exports, and an unsafe entry in the included inventory causes closed failure
- AND an existing approved plan retains its original inventory interpretation and digest

### Requirement: Evidence-backed delegated delivery
For delegated execution, delivery SHALL use qualified paired role bindings and verified claim, settlement and handover before applying gate, exact-candidate and continuation policy. The orchestrator SHALL remain the only Git and native task writer.
#### Scenario: Next hands the request to delivery
- WHEN the operator uses `openspec-next` to resume a delegated change
- THEN it resolves the full change and workspace and passes the original restrictions to delivery
- AND read-only inspection launches nothing, and delivery alone decides the eligible outcome or group using approved identity, authority, dependencies, budget and stops.
#### Scenario: Continue in native order
- WHEN a settled implementer handover matches the assignment and post-worker scope and hard invariants pass
- **THEN** the orchestrator runs the required gates, controls task progress and commit batches, and obtains fresh independent read-only acceptance for the exact candidate
- AND a permitted dependent Task-Guided group starts only after the predecessor's accepted evidence, while Goal-First returns its approved local outcome through the same gates.
#### Scenario: Evidence or authority is missing
- WHEN ownership is uncertain, the handover fails, review is missing or stale, gate evidence is invalid, or a narrower restriction or separate grant prevents advancement
- **THEN** delivery preserves the relevant candidate and attempt and reports the stop predicate with zero dependent starts
- AND it never treats process completion as review or acceptance, widens the grant, substitutes an inline writer or publishes by implication.
#### Scenario: Exact candidate receives an in-scope finding
- WHEN verified evidence identifies a routine in-scope defect within the held grant
- **THEN** delivery consumes the existing cumulative group correction budget or its narrower inherited limit and reruns exact-SHA gates and independent review for the successor
- AND a missing evidence record, exhausted budget, material direction drift or failed containment stops without manufactured acceptance.
#### Scenario: Advertise a runtime only after qualification
- WHEN an operator reads the distributed role configuration and supported-route documentation
- **THEN** it reflects the exercised version, client, route and roles and current package versions, with unqualified routes identified as unsupported
- AND the live qualification record uses separate bounded authority and an independently controlled supervisor and demonstrates both successful delivery and fail-closed behavior without publication.

### Requirement: Native task completion admission
Under verified adopting policy, protected finish SHALL accept a task-completion child only after re-verifying its exact parent's sealed zero-waiver result and the child's one permitted native task edit. It SHALL keep the original review SHA and gate the actual finish head independently.
#### Scenario: Accepted checkbox transition
- WHEN the proposed finish head has exactly one parent which is the admitted zero-waiver reviewed and gated SHA, and the orchestrator flipped one or more previously unchecked accepted native task IDs to lowercase `[x]`
- **THEN** the guard verifies that the sole changed path is that change's `tasks.md`, mode and every other byte match, and both snapshots have the same approved plan digest
- AND finish requires complete native tasks, promoted current specs, a clean exact-head disposable gate readback, and separate finish authority bound to the child SHA
- AND retained evidence identifies the exact reviewed parent, acceptance child and changed task IDs without rewriting the review as a child review
#### Scenario: Unproved checkbox claim
- WHEN a parent, review, waiver, task ID, status transition, mode, exact byte difference, digest, current spec or exact-head gate fails verification
- **THEN** admission stops. A change outside the exception follows the ordinary exact-candidate review and gate route.

### Requirement: Bounded paid contained-review authorization
Eligible independent reviews SHALL retain integrated-parent mode, phase and ceiling checks, pinned external host configuration and durable accounting. Support automatic and separately granted explicit launches; newly adopted budgets use tokens or explicit unlimited mode, and older frozen authority retains its pinned rules.

#### Scenario: Default mode and configured ceilings
- **WHEN** the verified integrated parent selects a budget policy
- **THEN** enforce that policy's finite review, packet and applicable token limits or tighter grants across the durable change ledger, including every invocation.

#### Scenario: Concurrent or resumed automatic use
- **WHEN** an eligible automatic launch is proposed
- **THEN** verify exact review identity, phase, host hash and scope, and serialize the applicable bounded accounting before contact; prevent replay and over-allocation.

#### Scenario: Missing or exceeded automatic bounds
- **WHEN** a phase, pin, effective bound or required accounting cannot be verified or is exceeded
- **THEN** refuse launch; only a matching signed extension can raise an eligible cap within the integrated ceiling.

#### Scenario: Single-run authority
- **WHEN** a run uses explicit admission, is a retry, or is governed by inherited single-run policy
- **THEN** require distinct exact authority with the applicable budget and exposure. Review authority cannot grant plan approval, execution, finish or profile updates.

### Requirement: Optional candidate-bound local pre-PR harness
Delivery SHALL support an optional declarative CLI or MCP harness in external host configuration. Before final review and PR push, the configured harness SHALL check the exact committed candidate in a standalone detached clone and seal JSON with `schemaVersion`, `harnessId`, `candidate`, `verdict`, `findings` and `observedAt`.
#### Scenario: Configured harness for the committed SHA
- WHEN delivery prepares final review and protected publication for a committed candidate and a local harness is configured
- **THEN** the authorized check runs with its working directory and scan target bound to the same clean, standalone detached clone at that SHA, and the host verifies the sealed result's schema, configured identity, committed SHA and verdict
- AND final review and pre-push checks consume that verified result. Missing, invalid, stale or non-passing evidence blocks progress and a changed SHA requires a new result.
#### Scenario: Reject a linked or mismatched checkout
- WHEN the proposed clone is a linked worktree, attached to a branch, dirty, aliases the mutable source checkout, or is at another SHA
- **THEN** refuse both CLI and MCP invocation and refuse a passing seal if the required checkout identity or cleanliness no longer holds on return.
#### Scenario: Harness disabled
- WHEN there is no configured harness
- **THEN** delivery proceeds under the existing independent review and protected finish requirements.
#### Scenario: Configured check needs separate authority
- WHEN a configured harness would expose data externally, invoke a paid service or trigger external automation
- **THEN** delivery requires the applicable separate authority before activation. A harness result cannot substitute for independent review.
#### Scenario: Repository-local harness example
- WHEN the project presents its local harness and standing $0 trigger examples
- **THEN** its guides show Aikido local scan and `aikido_deep_review` using the generic detached-clone and result contracts, including the linked-worktree `git ls-files` failure mode
- AND the portable skills contain no Aikido-specific adapter or dependency.

### Requirement: Operator workflow guidance
The distribution SHALL publish a current guide index and visual walkthrough of prompt authority, checkpoints, external settings, native schemas and protected closure.
#### Scenario: Current role and schema setup
- WHEN an operator sets up a role or optional native schema
- **THEN** the synchronized guides show effective settings, supported routes and limits, fixture versus live evidence and operator decisions. Native schema inputs stay within the same frozen identity and evidence checks.
#### Scenario: Review and closeout text
- WHEN an operator follows protected finish guidance
- **THEN** show optional exact-candidate pre-PR harness setup and evidence, repository-local Aikido checks and trigger examples, and explicit issue closure after accepted integration and archive readback. The closure PR template omits auto-close keywords.

### Requirement: Explicit external AI role configuration
Enabled roles SHALL use validated external bindings. Non-review roles retain their supported role tuples and version policy. The Direct-CLI Reviewer uses client, model, optional reasoning effort, timeout and packet concurrency with trusted accounting settings.
#### Scenario: Resolve a supported explicit binding
- WHEN an operator selects an enabled role and supported values
- **THEN** map the approved settings deterministically into the selected CLI or OpenSpec opener and verify the effective binding. Non-AI harnesses require only their own settings.
#### Scenario: Reject missing or unsupported role settings
- WHEN a required setting is absent, ambiguous, overridden or unsupported
- **THEN** refuse dispatch and report the failed predicate without substituting global settings or another adapter.

### Requirement: Flexible audited runtime version policy
External role configuration SHALL keep audited version floors and inclusive optional maximums, exact pins and explicit version comparison opt-outs on applicable routes.
#### Scenario: Compare observed versions
- WHEN comparison is enabled
- **THEN** accept the configured version or range and reject a mismatch. Required runtime identity and qualification checks still apply.
#### Scenario: Audit an explicit opt-out
- WHEN comparison is explicitly disabled
- **THEN** retain the observed version and audit state. Identity, effective settings and applicable boundary failures still block launch.

### Requirement: Moderated external host discovery and setup
Discovery SHALL be fast, redacted and read-only across supported desktop OSes. Setup SHALL preview exact external paths, bytes and raw SHA-256 before writing only on matching confirmation.
#### Scenario: Discover installed or unavailable tools
- WHEN discovery inspects installed clients and OpenSpec
- **THEN** report available paths, observed versions and locally observable options. Mark unavailable tools missing and unverifiable facts unknown.
#### Scenario: Dry-run approved role choices before writing
- WHEN the operator selects reviewer client, model, optional reasoning effort, timeout and packet concurrency
- **THEN** preview the minimal host settings and any other requested role-binding or opener outputs. Normal host authentication needs no relay, tier or cloned auth-home setup.
#### Scenario: Refuse conflicting or changed destinations
- WHEN a confirmation is stale, output would touch a repository or live profile, or the destination is unsafe or unapproved
- **THEN** refuse writes and preserve existing files, profiles and credentials. Discovery and setup perform no inference or installation.
#### Scenario: Report the observed Grok version
- WHEN a trusted installed Grok produces recognized version output
- **THEN** report its observed version. Supported legacy output remains recognized for the Implementer identity.
#### Scenario: Stage an explicit alternative reviewer
- WHEN the operator chooses any supported reviewer
- **THEN** verify the exact client and effective settings, and surface any host or capability blocker before launch without fallback.

### Requirement: Deterministic isolated distribution verification
Local and CI test gates SHALL preserve equivalent behavioral and security assertions, isolated mutable fixture state and explicit fixture HOME. The launcher recovery test SHALL prove the original supervisor can settle and publish exactly one handover after its launcher is killed.
#### Scenario: Recovery under repeated execution
- WHEN isolated runs exercise launcher startup, termination, original-attempt recovery and replay
- **THEN** test synchronization distinguishes a live launcher from one that has already exited, the same supervisor publishes one sealed late handover, and recovery replay returns the same result without an `ESRCH` failure or a false pass.
#### Scenario: Isolated performance comparison
- WHEN the seven slow suites are scheduled across parallel or sharded isolated fixture runs
- **THEN** the gate retains equivalent assertions, aggregates failures and completes once for each required test
- AND comparable baseline and candidate timings on the same documented runner class test the approximately 8–12 second target. If optimization cannot preserve deterministic isolation, retain serial scheduling for the affected component and record the blocker.

### Requirement: Operator-signed review cap extension
The workflow SHALL accept a host-retained operator-signed grant for an eligible review-count or token-cap extension only against the exact approved plan, change and durable ledger. The extension SHALL operate prospectively within original integrated ceilings and retained scope; existing USD grants retain their pinned interpretation.

#### Scenario: Extend a partially consumed cap
- **WHEN** the host verifies signature, grant identity, validity window, frozen plan and digest, change, execution authority, ledger identity and requested eligible cap
- **THEN** record the extension once and apply it prospectively within integrated ceilings, preserving prior accounting, uncertainty, restrictions and exact-candidate evidence.

#### Scenario: Refuse invalid or competing extensions
- **WHEN** authority, identity, ledger binding or caps are invalid, stale, replayed, ambiguous or exceed permitted bounds
- **THEN** refuse any increase, serialize competing claims, and stop on unavailable budget; retries still need applicable authority.

### Requirement: Direct contained review launch guidance
Published examples SHALL use standalone Node launch and identify exact input bindings and held authority.
#### Scenario: Review invocation in Codex
- WHEN following a documented candidate or approach launch
- **THEN** invoke `node …/review-candidate.mjs` directly, preserve host permission checks, and keep offline preparation, live admission, replay and readback as separate steps.

### Requirement: Synchronized Direct-CLI review distribution
The packaged workflow SHALL use one default Direct-CLI review route, synchronized setup and documentation across both complete skills and their Claude bundles, and a prospective policy boundary for existing plans.
#### Scenario: Verify the exact build and documentation inventory
- WHEN the exact candidate is verified
- **THEN** check the advertised package file sets, shared script parity, required version bumps, current links and executable launch examples. Synchronize README, root and owning skill contracts, Claude and OpenSpec installation, workflow, review configuration, external backends, worker runtime, reviewer, operator runbook and tutorial guides.
- AND the integration spec occupies at most 63,488 UTF-8 bytes, the archive tree is unchanged, and current references to retired components are removed except for any indispensable, documented receipt compatibility field.
#### Scenario: Review governed by an existing plan parent
- WHEN a planning, execution or finish review is governed by an integrated parent whose policy selected the original reviewer
- **THEN** keep that exact review policy, pins, captures, zero-waiver checks and approved authority. A new default takes effect only under the adopting integrated parent.
- AND if a receipt field cannot be migrated without breaking an active admission or finish reader, preserve and verify the exact minimal field and document its applicability. A mixed or unknown schema does not establish successful replay.

### Requirement: Intent-first operator prompting guidance
The public tutorial SHALL teach intent-first prompts, bounded goals and Change Briefs, exceptions and verified resumption.
#### Scenario: Short turns
- WHEN following proposal and local delivery
- THEN show 3–4 typical turns through protected finish and each authority stop, including approval alone and separate local grant
- AND explain `draft only`, `no commits`, `group 1`, `keep the worktree`, `task-guided`, `explicit`, and agent policy and SHA checks without pasting or lookups
#### Scenario: Briefs
- WHEN drafting a brief
- THEN put fail-closed fallback in the goal, distinguish invariants from adaptable assumptions and limit mechanisms to essential boundaries
- AND separate planning and execution acceptance, verify pins read-only before proposing, explain mode eligibility and distinguish stops from budgeted recovery
#### Scenario: Exceptions
- WHEN facing failure or handoff
- THEN pair visuals with exception flow and a Never Auto-Approves list covering exact approval, scope or safeguard changes, separate spend and external grants, protected publication and post-release profile changes
- AND cover bounded fixes, evidence-backed escalation and resumption, fresh sessions at settled phases or ~60% context, and fresh-session loading after authorized sync

### Requirement: Codex CLI approval ergonomics
The runbook SHALL link to portable Codex CLI launch and approval troubleshooting in the tutorial.
#### Scenario: Scoped launch
- WHEN launching Codex
- THEN show `codex --approve-for-me -C "$CHANGE_WORKTREE" --add-dir "$CHANGE_RECORDS"`, `/status` for writable roots and sandbox approvals versus delivery authority
- AND prefer `apply_patch` and direct `review-candidate.mjs` calls and explain prefix mismatches from heredocs, redirects and compound wrappers
- AND show approval-based rechecks of misleading `gh auth status` failures in network-blocked workspace-write before auth changes

### Requirement: Isolated parallel gate capture
The delivery runtime SHALL capture a complete declared gate bundle for one exact revision with independent gates running concurrently in isolated snapshots and seal their individual results and provenance.
#### Scenario: Capture independent gates
- WHEN the authorized gate bundle includes tests, build, strict OpenSpec validation, issue-required metadata validation and the configured Hermes v16 scan
- **THEN** each gate runs against the same exact revision in an isolated snapshot and the sealed bundle binds commands, revision, outputs and exit statuses
- AND acceptance requires every required gate to pass and isolation and snapshot integrity to be verified
#### Scenario: Incomplete or unsafe capture
- WHEN a gate fails, is omitted, interferes with another gate, cannot be bound to the revision, or its isolation cannot be proved
- **THEN** the bundle cannot pass and the workflow retains the failure and uses the complete sequential fallback when eligible

### Requirement: Verified checkbox-only gate inheritance
The delivery runtime SHALL permit a narrow fast path for a direct task-completion child only with a verified passing full-gate parent and a proof that the sole change is authorized native task checkbox completion.
#### Scenario: Proven task-only child
- WHEN the exact direct parent has a verified passing full gate bundle and task completion proves the child's sole diff is eligible checkboxes in tasks.md
- **THEN** run strict OpenSpec validation, issue-required metadata validation and task-completion proof on the exact child, retaining the parent bundle and both revision identities
- AND the fast path does not claim that skipped gates ran on the child
#### Scenario: Any unproved edge
- WHEN the child includes a code, mode, other file or ineligible task change, or the parent evidence or proof is missing or stale
- **THEN** refuse inheritance and require a full exact-child gate bundle

### Requirement: Measured test-suite performance
The project SHALL measure test performance on comparable baseline and candidate runners and preserve behavioral and security coverage through equivalent test refactoring.

#### Scenario: Performance acceptance
- **WHEN** the full test suite is profiled and optimized
- **THEN** retain baseline and candidate full-suite wall and CPU timings and the five slowest suite timings on the same comparable runner
- **AND** require at least 50 percent lower wall time and 55 percent lower CPU time, at most 26 seconds wall and 380 CPU-seconds on the 32-core baseline host, and at most 58 seconds wall and 240 CPU-seconds with local four-core affinity (taskset -c 0-3 npm test); observe GitHub Actions 4-vCPU CI during finish

#### Scenario: Equivalent coverage and hygiene
- **WHEN** repetitive subprocess tests, tombstones, historical archive assertions or literal version pins are refactored
- **THEN** retain equivalent behavioral and security checks, positive and negative real-process CLI smoke, active and archive metadata validation, synthetic promotion coverage and export budgets
- **AND** require aggregate V8 line, branch and function coverage across scripts and skills at least equal to the pre-change baseline, at least 90 percent line coverage for review-preflight.mjs, passing parallel and serial suites, reliable contention tests and successful local-update cleanup

#### Scenario: Immutable Git read optimization
- **WHEN** delivery or independent review memoizes or batches Git reads
- **THEN** bound caching to immutable full-OID object, tree, ancestry and attribute-free diff reads keyed by verified physical object-store identity after live environment, canonical-root, topology and attribute-absence checks; preserve graft, replace-ref and alternate rejection and live working-tree status checks

### Requirement: Bounded driver commands
The delivery runtime SHALL provide deterministic gate-capture, PR-watch and finish-preflight commands with explicit inputs, bounded operation and machine-readable results.
#### Scenario: Observe a PR
- WHEN an authorized operator watches a specified PR and exact head
- **THEN** polling observes a finite deadline and reports changed head, failure, completion or timeout without granting publication, merge or retry authority
#### Scenario: Preflight and capture
- WHEN a driver requests finish preflight or gate capture
- **THEN** the command validates identity and held authority, reports missing evidence, and does not bypass existing protected finish admission

### Requirement: Direct Driver and prospective policy
The system SHALL distinguish the Operator, optional Supervisor, Driver and independent Reviewer, and apply new proposal policy only from a verified integrated parent.

#### Scenario: Direct work under adopting parent
- **WHEN** a later change is authorized under the adopting parent without exclusive worker mode
- **THEN** the Driver may perform bounded plan, implementation, tests, documentation, task and Git work while review remains independent and read-only.

#### Scenario: Earlier plan
- **WHEN** a change was approved under an earlier parent
- **THEN** its original policy and authority remain in force.

### Requirement: Bounded mechanical companions
The system SHALL allow only verified mechanical version, inventory and DOX companions declared by the repository when affected skill packages are in scope, and reject substantive or unrelated changes outside approved scope.

#### Scenario: Required companion
- **WHEN** a scoped skill change requires an allowlisted version or inventory update
- **THEN** planning preflight identifies exact affected assertions and accepts only verified mechanical companion edits.

#### Scenario: Unauthorized drift
- **WHEN** an edit is unrelated or substantive beyond the approved contract
- **THEN** delivery stops for renewed authority.

### Requirement: Prospective review budget defaults
Newly adopting policy SHALL declare a token or unlimited budget and finite packet or round guard. A two-round convergence guard is the default, with tighter held limits honored. Earlier policy retains its original ceilings.

#### Scenario: Tighter grant
- **WHEN** the current operator grant sets a lower applicable limit
- **THEN** the lower limit governs all launches and settlement.

#### Scenario: Legacy frozen plan
- **WHEN** a plan was frozen under a USD-based integrated policy
- **THEN** replay and remaining authority retain that policy rather than silently converting or resetting its ledger.

### Requirement: Guard unapproved ignored dependencies and bound inventory loading
Guarded change verification SHALL reject unapproved ignored inputs capable of affecting verification and SHALL enforce finite file-count and byte limits before loading contributor-controlled planning inventories.

#### Scenario: Ignored dependency override
- **WHEN** a guarded change worktree contains an unapproved ignored dependency or executable override, including a local `node_modules` directory
- **THEN** the guard refuses verification rather than treating the worktree as clean.

#### Scenario: Approved generated output
- **WHEN** an explicitly approved generated output is present and satisfies the existing safe-path checks
- **THEN** the existing approved-output handling remains available without admitting other ignored inputs.

#### Scenario: Oversized contributor inventory
- **WHEN** the inventory exceeds its file-count, individual-byte or aggregate-byte limit, or cannot be read completely within its limits
- **THEN** the guard fails closed before unbounded loading and does not accept a partial inventory.

#### Scenario: Inventory within bounds
- **WHEN** a safe complete inventory is within all applicable limits
- **THEN** the guard processes it with the existing identity and coverage semantics.
