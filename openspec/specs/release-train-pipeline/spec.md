---
metadata_version: 1
artifact: spec
capability: release-train-pipeline
---
# release-train-pipeline Specification

## Purpose

Define safe host-wide policy, opt-in templates, approvals and configuration for release train pipelines.

## Requirements

### Requirement: Resolve policy from trusted host identity

The runner SHALL resolve global policy and an optional sparse project override using only the trusted host-bound project key, with restricted exact-match keys, own-property lookup and rejection of case-fold collisions. It SHALL report the matched override and warn about unmatched keys.

#### Scenario: Trusted override selected

- **WHEN** a host-bound project has a matching policy override and the pipeline contains another project identity
- **THEN** only the host-bound override is selected, reported and validated.

#### Scenario: Invalid policy or ambiguous identity

- **WHEN** active policy has an unknown field, malformed value, case-fold key collision or attempts to weaken a structural invariant
- **THEN** compilation fails closed without executing the pipeline.

### Requirement: Merge policy overrides without weakening invariants

Scalars replace, allowed adapters are an allowlist, and mandatory policy steps merge by ID with explicit project removal. Compiler role, read-only and cancellation invariants SHALL remain immutable.

#### Scenario: Merge project override

- **WHEN** a project override replaces a scalar, defines an adapter allowlist, merges mandatory steps by ID and explicitly removes a project entry
- **THEN** the resolver applies each operation as specified while preserving compiler invariants.

### Requirement: Select configuration root precedence

The runner, watchdog, pipeline CLI, wave-train, explain and approve SHALL use one resolver. Its global root precedence SHALL be explicit CLI/API `--global-config-root`, `OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT`, then platform default.

#### Scenario: Override precedence CLI over environment over default

- **WHEN** CLI, environment and default roots are available
- **THEN** the CLI root wins; without it the environment root wins, otherwise the platform default wins.

### Requirement: Select platform configuration defaults

Linux, WSL2 and macOS SHALL default to `$XDG_CONFIG_HOME/openspec-delivery` or `~/.config/openspec-delivery`; Windows SHALL default to non-roaming `%LOCALAPPDATA%\openspec-delivery\config`, or `%USERPROFILE%\AppData\Local\openspec-delivery\config` when LOCALAPPDATA is unset.

#### Scenario: Platform defaults with no override

- **WHEN** the resolver runs on Linux, WSL2, macOS or Windows with no override
- **THEN** it selects the specified XDG or non-roaming Windows default and its applicable fallback.

#### Scenario: Windows legacy conflict and fallback

- **WHEN** LOCALAPPDATA is unset or the legacy roaming pipeline conflicts with the selected global-root project pipeline
- **THEN** the resolver uses the USERPROFILE local fallback in the first case and fails with a migration/conflict error in the second.

### Requirement: Locate global configuration files

The global root SHALL hold `policy.json`, `templates.json`, `approvals.json` and `<project>/pipeline.json`, and SHALL be distinct from `$RECORDS_ROOT/pipeline.json`. On Linux, WSL2 and macOS, `<global-config-root>/<project>` coincides with the default ADR 005 per-project configuration directory when neither is overridden.

#### Scenario: Global configuration locations

- **WHEN** the resolver locates host configuration for a project
- **THEN** it uses `policy.json`, `templates.json`, `approvals.json` and `<project>/pipeline.json` under the global root, separate from `$RECORDS_ROOT/pipeline.json`.

#### Scenario: Default XDG coincidence with no override

- **WHEN** neither root is overridden on Linux, WSL2 or macOS
- **THEN** the global project directory coincides with the ADR 005 default.

### Requirement: Reject conflicting project configuration roots

A divergent `OPENSPEC_DELIVERY_CONFIG_ROOT` SHALL fail closed if any global file or `policy_required: true` is active, or its pipeline exists and conflicts with the selected file. Otherwise standalone roots SHALL retain legacy behavior. Conflicts SHALL produce an explicit migration error without copying or merging.

#### Scenario: Divergent CONFIG_ROOT with active policy

- **WHEN** a custom project root diverges while global configuration or required policy is active
- **THEN** resolution fails with a migration/conflict error.

#### Scenario: Conflicting divergent pipeline

- **WHEN** a divergent project root has a pipeline conflicting with the selected file
- **THEN** resolution fails with a migration/conflict error.

#### Scenario: Standalone custom project root

- **WHEN** a custom `OPENSPEC_DELIVERY_CONFIG_ROOT` is used with no global files, required policy or conflicting pipeline
- **THEN** full legacy standalone behavior succeeds unchanged.

#### Scenario: Standalone Windows roaming default

- **WHEN** Windows uses `%APPDATA%\openspec-delivery\<project>` with no global files, required policy or conflicting pipeline
- **THEN** full legacy standalone behavior succeeds unchanged.

### Requirement: Keep host controls separate

WSL2 and Windows roots and approvals SHALL remain separate; host controls move between hosts only by explicit export/import.

#### Scenario: Separate host controls

- **WHEN** an operator moves controls between WSL2 and Windows
- **THEN** roots and approvals remain isolated and movement requires explicit export/import.

### Requirement: Clamp typed policy ceilings

The runner SHALL clamp only explicitly typed host ceilings with provenance recording requested, effective, source and rule_id. Concurrency, review rounds and triage attempts have floors of one; stall timeout has a positive floor strictly below timeout.

#### Scenario: Concurrency is constrained

- **WHEN** requested stage concurrency exceeds the host ceiling
- **THEN** runtime enforces the ceiling without rewriting the graph and reports the clamp.

### Requirement: Apply ceilings to runtime selections

Tick SHALL cap effort and timeout for every slot selection, including correction and retry stepEffort, effort profiles and recovery triageProfile.

#### Scenario: Runtime selection honors timeout

- **WHEN** correction or triage requests excess time
- **THEN** enforce the policy timeout ceiling

### Requirement: Clamp escalation and continue within budget

Every correction, retry `stepEffort` and triage `triageProfile` selection SHALL clamp above the usable rung, record `policy_clamped` provenance and apply that rung’s timeout ceiling. Execution SHALL continue at the usable rung while the applicable budget remains, including when initial effort equals it; required `secondOpinion` SHALL run per policy.

#### Scenario: Correction or triage reaches the effort ceiling

- **WHEN** correction, retry or triage escalation requests more than `effort_max`
- **THEN** the selection is clamped with `policy_clamped` provenance and the usable rung timeout ceiling, and execution continues at the usable rung while its applicable budget remains.

#### Scenario: Initial effort at the ceiling

- **WHEN** initial review or triage effort equals `effort_max` and its budget remains
- **THEN** it executes at that effort and required `secondOpinion` runs per policy.

### Requirement: Select a usable effort rung

`effort_max` SHALL select the highest adapter-supported and role-permitted rung under `selectEffort` at or below the maximum. Compilation SHALL fail closed if no permitted rung exists.

#### Scenario: Clamp to a usable rung

- **WHEN** the maximum is above a supported and role-permitted rung but that maximum itself is unavailable to the adapter or role
- **THEN** selection uses the highest permitted supported rung below it and its timeout ceiling.

#### Scenario: No permitted rung

- **WHEN** `effort_max: low` leaves a non-mechanical review step with no supported role-permitted rung
- **THEN** compilation fails closed.

### Requirement: Hold when required escalation cannot continue

With policy.json or policy_required, tick SHALL persist a slot hold on max_review_rounds or max_triage_attempts exhaustion or forbidden required escalation. Block integration and retain claim and custody through settlement and recap.

#### Scenario: First clamped escalation and exhausted budget

- **WHEN** stepEffort or triageProfile exceeds the usable rung
- **THEN** record the clamp, enforce that rung's timeout and hold at exhaustion

#### Scenario: Exhaustion without policy

- **WHEN** a policy-free slot exhausts its budget, including templates-only use
- **THEN** record failure and require a Decision Card, operator parking, recap and claim settlement

#### Scenario: Policy blocks required escalation

- **WHEN** policy forbids required escalation or secondOpinion
- **THEN** hold without exceeding limits or integrating

#### Scenario: Settle a held policy-enabled wave

- **WHEN** policy changes during a hold
- **THEN** retain pins through operator settlement, recap and claim closure. Apply edits only to a new wave

### Requirement: Reject conflicting reviewers and failed mandatory checks

A conflicting policy-locked reviewer SHALL fail compilation; mandatory gate or review timeout SHALL NOT count as a pass. Invalid numeric values fail closed.

#### Scenario: Required review cannot pass

- **WHEN** review rounds are exhausted, a mandatory gate times out, or a locked reviewer conflicts with the policy ceiling
- **THEN** integration is blocked or compilation fails as appropriate.

### Requirement: Preserve standalone pipeline compatibility

Tick SHALL preserve standalone compilation without global configuration or required policy.

#### Scenario: Standalone compatibility

- **WHEN** compiling standalone
- **THEN** keep effective output, legacy digest and host.pipelines behavior byte-identical

#### Scenario: Standalone failed terminal settlement

- **WHEN** a standalone slot fails terminally
- **THEN** require a Decision Card, operator parking, recap and claim settlement

### Requirement: Bind composite approvals to execution inputs

When global configuration or required policy exists, approval SHALL bind a canonical composite of contract version, pipeline, runner options and effective policy including clamped options.

#### Scenario: Option changes invalidate approval

- **WHEN** a policy-enabled pipeline changes triage attempts, stall timeout, update policy or another bound execution option
- **THEN** the composite digest changes and execution requires matching approval.

### Requirement: Record fingerprints separately from approval digests

Metadata, provenance, warnings, timestamps and absolute paths SHALL be excluded from the composite approval digest; host identity and policy, selected template and local pipeline fingerprints SHALL be recorded separately.

#### Scenario: Advisory metadata changes

- **WHEN** only non-semantic metadata changes
- **THEN** the composite approval digest is unchanged while the relevant source fingerprint changes.

### Requirement: Keep host identity immutable

The runner SHALL verify owner-private host and pipeline bytes outside every worktree against operator-approved SHA-256 pins in grant.json before use and each effect. Registry host_sha256 and grant_sha256 SHALL agree. Composite approval edits SHALL never repin inputs.

#### Scenario: Host identity remains pinned

- **WHEN** composite approvals are updated
- **THEN** the host file, registry host_sha256 and grant-bound digests remain unchanged

#### Scenario: Standard or custom host
- **WHEN** selecting host.json or an explicitly pinned runner-host.mjs
- **THEN** bind exactly one host, pipeline.json, project, vault and policy_required before execution, preserving legacy host.pipelines for pinned custom modules
- **AND** hold on missing, changed, linked, shared or ambiguous inputs without fallback or import

#### Scenario: JSON command
- **WHEN** the built-in adapter runs an approved executable
- **THEN** require a validated argv array, allowlisted cwd and environment and direct spawn with shell disabled
- **AND** reject shell strings, interpreter escapes, unapproved paths and option injection before launch

### Requirement: Store and update composite approvals privately

Composite approvals SHALL reside in owner-private `$GLOBAL_CONFIG_ROOT/approvals.json`; approve and revoke SHALL lock, compare-and-swap and atomically update that store without mutating the host file or its hash. Once `policy_required: true`, legacy `host.pipelines` digests SHALL be retired and rejected and matching composite approvals in the store SHALL be required.

#### Scenario: Policy adoption retires legacy approvals

- **WHEN** policy is adopted on a host with legacy pipeline digests
- **THEN** those digests are rejected, composite approval is required in the separate store, and approval updates leave `host_sha256` unchanged.

### Requirement: Migrate pipeline configuration on policy adoption

On adoption the host SHALL set `policy_required`, retire prior host pipeline approvals and move the legacy records pipeline to the global root using crash-safe migration.

#### Scenario: Adopt policy with a legacy pipeline

- **WHEN** a host adopts policy with a legacy records pipeline
- **THEN** it requires policy, retires prior host pipeline approvals and migrates the pipeline crash-safely.

### Requirement: Select pipeline files with global configuration

Whenever `policy.json`, `templates.json`, `approvals.json` or `policy_required: true` is active, the global-root project pipeline SHALL be preferred; the records-root pipeline is eligible only if it is absent. Both present SHALL cause a migration error; an invalid preferred file SHALL NOT fall through.

#### Scenario: Conflicting migration files

- **WHEN** both preferred and legacy pipeline files exist or the preferred file is invalid
- **THEN** the runner stops rather than selecting the legacy file.

#### Scenario: Templates-only pipeline selection and conflict

- **WHEN** only `templates.json` is active and the global-root project pipeline exists
- **THEN** it is selected; if both pipeline files exist resolution fails with a migration error, and if the preferred file is invalid resolution fails without falling through to the records-root file.

### Requirement: Fail closed on policy and fallback errors

Missing, unreadable, invalid or improperly protected required policy SHALL halt. Policy, custody, schema, template and approval failures SHALL NOT use validated fallback; any retained fallback SHALL match all current input fingerprints and revalidate under current policy.

#### Scenario: Policy is removed after adoption

- **WHEN** required policy is missing or unreadable
- **THEN** the runner and watchdog stop without using cached pipeline data or retired approvals.

### Requirement: Document policy adoption behavior

`references/handover.md` SHALL describe global resolution, `policy_required`, the live approval store, fallback rules and unchanged standalone legacy behavior.

#### Scenario: Handover explains policy adoption

- **WHEN** an operator consults `references/handover.md` for adoption and standalone operation
- **THEN** it documents global resolution, `policy_required`, the live approval store, fallback rules and unchanged standalone legacy behavior.

### Requirement: Pin wave inputs and check live approvals

Tick SHALL read input bytes once at admission and freeze effective pipeline, options, composite approval and fingerprints for the wave. Each tick checkpoint and patrol SHALL reread disk approvals and halt actions on revocation, missing required policy or failed custody.

#### Scenario: Mid-wave approval revoked

- **WHEN** disk approval changes to revoked
- **THEN** halt before the next effect even with cached inputs

#### Scenario: Watchdog encounters missing required policy

- **WHEN** required policy disappears
- **THEN** patrol blocks actions without fallback

### Requirement: Validate pinned evidence during watchdog operations

Watchdog enrollment, binding, permits, patrol and recovery SHALL share the resolver, enforce policy_required and halt on host or evidence drift.

#### Scenario: Watchdog observes a mid-wave edit

- **WHEN** future policy, template or pipeline inputs change
- **THEN** check frozen composite approval and fingerprints. Apply edits only to the next wave

### Requirement: Protect configuration root custody

Roots SHALL be absolute and reject symlinks, junctions and reparse points, with owner-private permissions or ACLs.

#### Scenario: Unsafe custody

- **WHEN** a root traverses a symlink or has non-private permissions or an unacceptable ACL
- **THEN** preflight fails closed without using the configuration.

### Requirement: Report resolved custody inputs

Preflight SHALL report resolved root and policy digest.

#### Scenario: Preflight reports custody inputs

- **WHEN** preflight resolves a valid root and policy
- **THEN** it prints the resolved root and policy digest.

### Requirement: Bind and propagate the enrolled configuration root

Enrollment and wave inputs SHALL bind validated canonical global_config_root.

#### Scenario: Scheduler resumes an overridden root

- **WHEN** the scheduler lacks the enrollment override
- **THEN** patrol passes --global-config-root to tick and internalEnvironment forwards OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT so children check identical policy and approval

### Requirement: Propagate the pinned root to lifecycle children

Tick SHALL pass the pinned root to wave-train.mjs via --global-config-root and OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT.

#### Scenario: Lifecycle commands consume the root option

- **WHEN** tick invokes claim-wave or close-wave
- **THEN** use the validated root and strip the option and value before wave-close.mjs

#### Scenario: CLI root overrides ambient root for lifecycle children

- **WHEN** the CLI pins A over ambient B
- **THEN** both children use A in argv and environment

### Requirement: Consume the lifecycle configuration root

`wave-train.mjs` SHALL validate the canonical form and custody of `--global-config-root <path>` and its consistency with the child `OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT` and resolved root, then remove the option and its value from argv before delegating to `lifecycleCommand()` in `wave-close.mjs`. The latter SHALL remain unchanged with its strict `parseArgs` allowlist.

#### Scenario: Lifecycle root mismatch

- **WHEN** the lifecycle root option conflicts with the environment override or resolved root
- **THEN** `wave-train.mjs` rejects it before delegation.

### Requirement: Reject configuration root and digest mismatches

Legacy registry rows lacking the field resolve via platform default precedence; with `policy_required: true`, a root or digest mismatch fails closed. Any mismatch between enrolled, pinned and resolved roots SHALL hold and require explicit re-enrollment to change roots.

#### Scenario: Root or legacy evidence mismatch

- **WHEN** enrolled, pinned and resolved roots differ, or a legacy row with required policy resolves to a mismatched root or digest
- **THEN** the wave holds without fallback and a root change requires explicit re-enrollment.

### Requirement: Resolve explicitly selected templates

Templates SHALL be complete, independently valid and explicitly selected by a single-level local extends. Resolution order SHALL be template, local operations, policy, then compiler, with template steps followed by local additions and policy steps.

#### Scenario: Explicit template selection

- **WHEN** a local pipeline selects a complete independently valid named template with single-level `extends`
- **THEN** the resolver orders template steps, local additions and policy steps before compilation and preserves immutable identities.

### Requirement: Protect immutable and reserved step identities

IDs SHALL be globally unique and immutable; `policy_` is reserved for injected policy steps. Local add, patch and disable SHALL reject duplicate, missing, reserved or immutable targets as applicable.

#### Scenario: Reserved identifier

- **WHEN** a project adds or patches a `policy_` identifier
- **THEN** resolution rejects the operation.

### Requirement: Restrict local operations on single-step stages

Single-step implement, fix and recap stages SHALL permit patch only.

#### Scenario: Single-step stages permit patches only

- **WHEN** a local operation adds or disables a step in implement, fix or recap
- **THEN** resolution rejects it; a valid mutable-field patch is accepted.

### Requirement: Protect locked steps and dependencies

Disable SHALL reject locked or depended-on steps without rewiring. Locked steps originate only in policy and cannot depend on project-controlled steps.

#### Scenario: Dependency prevents disable

- **WHEN** a local disable targets a step still required by another remaining step
- **THEN** resolution fails without rewiring dependencies.

#### Scenario: Locked step custody

- **WHEN** a local operation disables a locked policy step or a policy step depends on a project-controlled step
- **THEN** resolution rejects it.

### Requirement: Require candidate-bound policy checks in review

Candidate-bound mandatory `policy_` review and gate steps SHALL be allowed exclusively in `verify_and_review`; all other stages SHALL be rejected at compile time. Mandatory steps SHALL pass on the final candidate SHA before integration.

#### Scenario: Policy step in an invalid stage

- **WHEN** a mandatory `policy_` review or gate is placed outside `verify_and_review`, including preflight, implement, fix, integrate, archive or recap
- **THEN** compilation fails.

#### Scenario: Mandatory review cancelled

- **WHEN** a policy-locked review is skipped, cancelled or times out in a round
- **THEN** it must pass on the final candidate SHA before integration.

### Requirement: Validate active configuration fields

Unknown fields SHALL fail closed in global policy, the active project entry and the selected template; inactive project entries and unused templates SHALL NOT block resolution. Arbitrary advisory fields are permitted only within metadata, with a length-limited description treated as untrusted quoted data. Schema URLs SHALL NOT be fetched and unknown fields SHALL NOT be interpreted by a model.

#### Scenario: Unused future template

- **WHEN** an unused template contains an unknown future field but the selected template and active policy are valid
- **THEN** resolution succeeds.

### Requirement: Explain materialized configuration provenance

Shipped schema and documentation own introduction, deprecation and migration annotations. Explain SHALL display the materialized pipeline, per-field policy, template or local provenance and clamp entries.

#### Scenario: Explain provenance

- **WHEN** explain resolves a selected template with local overrides and a policy clamp
- **THEN** it displays the materialized pipeline, sources of fields and requested and effective clamped values.

### Requirement: Require explicit interactive global edit selection

Only an interactive operator prompt explicitly naming `policy.json` or `templates.json` SHALL select a global edit; ambiguous prompts default local and unattended or repository-sourced content cannot trigger global edits.

#### Scenario: Ambiguous operator request

- **WHEN** an interactive prompt does not explicitly name either global target
- **THEN** it targets only the local pipeline and writes no approval.

#### Scenario: Unattended global request

- **WHEN** an unattended turn or repository content requests a global edit
- **THEN** the configurator refuses the global edit.

### Requirement: Apply configuration patches with custody safeguards

A bounded structured patch SHALL be applied by a deterministic writer that fully validates policy, preserves untouched metadata and unused templates semantically, restricts canonical paths, checks private custody, locks and compare-and-swaps the read digest, and uses atomic write, fsync and rollback snapshots.

#### Scenario: Concurrent configuration edit

- **WHEN** the file changes between reading and committing a proposed patch
- **THEN** compare-and-swap fails and the writer does not overwrite the concurrent change.

#### Scenario: Path and preservation checks

- **WHEN** a patch attempts path traversal or a noncanonical target, or edits a valid field alongside untouched metadata and unused templates
- **THEN** unsafe paths are rejected and a valid edit preserves the untouched metadata and unused templates semantically.

### Requirement: Revalidate rollback and separate approval

Rollback SHALL use the same validation and approval path. The configurator SHALL NOT write approvals; a separate approve command SHALL preview a best-effort, non-authoritative scan of both roots and explicitly approve selected composites without a registry.

#### Scenario: Edit does not grant approval

- **WHEN** a configuration edit is validated and written
- **THEN** it does not grant approval; approval requires a separate operation.

#### Scenario: Rollback revalidation and batch approve preview

- **WHEN** an operator rolls back a snapshot and separately requests batch approval
- **THEN** rollback undergoes the same validation and approval path, and the separate approve command previews a best-effort non-authoritative scan of both roots before explicitly approving selected composites without a registry.

### Requirement: Preview private runner inputs offline

The pipeline CLI SHALL offer a scaffold preview with identical default and explicit `--dry-run` behavior. It SHALL render a complete pipeline accepted by `compilePipeline()`, a schema-valid expired grant template with explicit replacement instructions, and a reference host binding that cannot authorize work. Preview SHALL NOT load operator code, write files, approve, enroll, install services or contact external systems.

#### Scenario: Preview before provisioning

- **WHEN** an operator requests a scaffold with no existing runner files
- **THEN** both preview forms return identical starter content and the same SHA-256 preview digest without creating roots or changing existing state
- **AND** the grant passes structural validation but fails the live time check

#### Scenario: Prevent implicit activation

- **WHEN** a caller combines `--dry-run` with `--apply` or supplies unrelated approval or mutation flags
- **THEN** the CLI rejects the invocation before any side effect

#### Scenario: Review pins on each platform

- **WHEN** preview runs on native Windows, Linux, WSL2 or macOS
- **THEN** it prints platform-appropriate commands to validate and digest the completed grant, review and hash final host bytes and enroll the project with both independent pins and the selected configuration root
- **AND** it keeps pipeline approval separate and leaves enrollment to the operator

### Requirement: Create only reviewed private starter files

Only explicit `scaffold --apply <PREVIEW_SHA256>` SHALL permit scaffold writes. The CLI SHALL recompute the digest over the operation, destination, platform, filenames and exact starter bytes and verify custody before creation. Scaffold SHALL never execute operator code, issue live grants, approve digests, enroll a registry, dispatch work, authorize spend or merge, or install timers.

#### Scenario: Apply a matching preview

- **WHEN** an operator supplies the matching digest for a verified owner-private records root outside Git with all targets absent
- **THEN** the CLI exclusively creates only `pipeline.json`, an expired `grant.json` template with explicit placeholders and an inert `runner-host.mjs` matching the preview bytes
- **AND** files are owner-only with mode 0600 on POSIX or private NTFS ACLs on Windows

#### Scenario: Reject digest mismatch

- **WHEN** the apply digest is malformed or differs from the regenerated preview because the destination or content changed
- **THEN** the CLI fails without writing files or updating approvals

#### Scenario: Preserve existing files

- **WHEN** any target already exists, including a dangling link
- **THEN** the CLI rejects the entire set before creating any file and leaves existing entries unchanged

#### Scenario: Reject unsafe roots

- **WHEN** the records root is missing, shared, inside Git, linked through an ancestor or lacks verifiable private ownership
- **THEN** apply fails without creating directories or files

### Requirement: Preview user timers without installing them

Watchdog --install-service SHALL retain all previews without execution. Render one registry patrol per minute using absolute paths and separate arguments for bounded tick --once per eligible project.

#### Scenario: Load and unload the macOS agent

- **WHEN** previewing ~/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist
- **THEN** use label com.openspec-delivery.wave-train-watchdog, integer StartInterval 60, RunAtLoad and AbandonProcessGroup true
- **AND** XML-escape ProgramArguments including spaces and ampersands, --registry and its path, --once and --json. Show user launchctl bootstrap and bootout separately

#### Scenario: Protect work across timer ticks

- **WHEN** previewing systemd --user and Windows Task Scheduler
- **THEN** specify KillMode=process and loginctl enable-linger guidance, enrolled-user overlap skip, Job Object containment and WSL2 wake guidance

### Requirement: Guide operators through setup and recovery

The published runner guide SHALL be linked from the supervision guide, delivery operations guide and README. It SHALL distinguish read-only checks from digest-bound starter creation, enrollment, potentially mutating patrol, and separately authorized timer installation.

#### Scenario: Move from Windows to WSL2

- **WHEN** an operator follows the migration procedure
- **THEN** the guide requires clean closeout and push before fresh native ext4 clones, transfers only ignored `_meta/local.md`, and keeps old checkouts read-only until verified
- **AND** it prohibits copying Git metadata or dependencies and mixing WSL2 Node with mounted Windows vaults or private roots

#### Scenario: Verify before enabling unattended work

- **WHEN** a novice follows any supported platform path
- **THEN** the guide covers native checkout, private roots, reviewed starter inputs, pinned dry-run, status, preflight and timer-context doctor before enrollment
- **AND** it requires review of one authorized manual patrol before scheduling and explains pause, edit, rollback and evidence-based crash recovery

### Requirement: Protect runner checkpoints

The runner SHALL be sole writer of two pretty-printed JSON formats under the private records root. No database or new cursor journal is permitted.

#### Scenario: Checkpoint contents
- **WHEN** the runner records a wave and its slots
- **THEN** each change's `runner-slot.json` binds change and wave to host_id, boot ID, PID, opaque process start token, launch_id, state, stage, head, deadline_at, last_tick_at, cumulative attempts and spend, planCommit and planDigest, and runner-captured gate and review receipts
- **AND** `waves/<wave_id>.json` freezes grant_id, wave_ordinal, members and started_at with idempotent closeout checklist pointers

#### Scenario: Unsafe storage
- **WHEN** a path crosses a link, junction, reparse point or WSL2 DrvFs mount, or owner custody and POSIX 0700 directories and 0600 files or private NTFS ACLs cannot be verified
- **THEN** reject access before reading payloads or publishing

#### Scenario: Replacement interrupted
- **WHEN** the writer replaces a checkpoint
- **THEN** sync a private sibling temporary file before atomic rename, retry only transient Windows EPERM or EBUSY within a finite bound and preserve the previous checkpoint on publication failure

### Requirement: Derive one safe slot outcome

Inspection SHALL apply safety guards before exact-HEAD prerequisites and return one advisory outcome. Driver handover claims SHALL never establish authority, merge, gate or review success, deadlines or process termination.

#### Scenario: Required observations
- **WHEN** inspecting a slot
- **THEN** verify wiki brief `change_id`, `lane`, `stage` and `scope_paths` for admission and use that scope for dirty diffs
- **AND** under a verified approved frozen plan, read OpenSpec `tasks.md` at exact candidate HEAD. Treat the candidate as implemented only when all required tasks are checked. Any unchecked required task selects phase2-apply when guards pass and PR absence is confirmed
- **AND** hold on missing or contradictory evidence from any required source

#### Scenario: Unsafe or incomplete evidence
- **WHEN** required records are missing, unreadable or corrupt, identities or host disagree, exit is unproven for an inactive owner, limits are exhausted, Git is rebasing, merging, cherry-picking or index-locked, or GitHub evidence is unavailable, incomplete or contradictory
- **THEN** hold without dispatch, including on snapshot errors that might conceal a PR

#### Scenario: Existing launch
- **WHEN** ownership is proven live or launching intent remains unresolved
- **THEN** report running for a verified live owner with valid evidence and hold otherwise, even after deadline expiry

#### Scenario: Interrupted work
- **WHEN** a proven dead owner leaves dirty work
- **THEN** suggest inspect-and-recover only for an unambiguous in-scope diff and hold otherwise

#### Scenario: Matching PR
- **WHEN** a unique PR matches the candidate and guards pass
- **THEN** suggest closeout only for merged state with verified merge commit, never from ancestry alone
- **AND** hold merged without proof, closed-unmerged, draft, CONFLICTING or DIRTY cases. For open PRs hold UNKNOWN mergeability or unknown merge state before failed checks, change requests, BEHIND or pending checks
- **AND** for remaining mergeable open PRs take the first match in order, even when BLOCKED
  1. review-fix for failed checks or REQUEST_CHANGES
  2. update-branch for BEHIND with a clear Refinery lock
  3. wait for pending or RUNNING checks
  4. merge-ready for CLEAN with passing required checks, satisfied reviews, zero unresolved threads and a clear Refinery lock
  5. hold otherwise, including unexplained BLOCKED or unresolved threads alone

#### Scenario: Refinery lock
- **WHEN** evaluating BEHIND or an otherwise merge-ready PR
- **THEN** check the `wave-train.mjs` Refinery lock record read-only before suggesting update-branch or merge-ready
- **AND** stop without falling through if the lock is unclear or held. Wait without dispatch for another slot's verified legitimate repository claim and hold for any other held, unreadable or mismatched claim

#### Scenario: Confirmed absence
- **WHEN** complete all-state PR discovery proves absence and guards pass
- **THEN** suggest push-and-pr for passing gates and approved review, review-fix for actionable findings after passing gates, dispatch-review for passing gates awaiting review, run-gates for an implemented candidate awaiting gates, phase2-apply for an approved frozen plan awaiting implementation, or phase1-propose for positively verified fresh work
- **AND** require runner receipts for the exact candidate and matching plan for every claimed pass and hold unmatched or conflicting evidence

### Requirement: Inspect without effects

Slot inspection SHALL give equivalent human and --json results without writes or dispatch.

#### Scenario: Explain a slot
- **WHEN** using status or explain-slot <change_id>
- **THEN** show all current slots or the named slot with state, HEAD, owner PID, age, deadline, last_tick_at, next action and redacted evidence. Mark unavailable values

#### Scenario: Scheduler environment
- **WHEN** running doctor --timer-context
- **THEN** check PATH tools, gh auth, noninteractive SSH or keychain, DrvFs and private custody without secrets or repairs. Fail readiness on errors or uncertainty

#### Scenario: Exhausted grant without a current wave
- **WHEN** an exhausted grant has no current wave
- **THEN** report exhaustion without slots. Explain-slot verifies final allowed wave membership before reporting inactive authority and rejects missing or inconsistent evidence

### Requirement: Reconcile one bounded tick

The runner SHALL serialize `tick --once` by OS exclusive creation per canonical records root, bind the lock to host, boot, PID and native start token, and bound inline commands and tick duration.

#### Scenario: Concurrent first acquisition
- **WHEN** independent processes race on a valid fresh root without `tick.guard` and the winner holds its lease
- **THEN** the runner SHALL bound publication retries, admit exactly one owner and return `null` (busy) to every other caller without throwing on transient publication or turnover
- **AND** a new caller can acquire after release

#### Scenario: Unsafe guard
- **WHEN** a guard is corrupt, redirected, persistently hard-linked or has a version other than numeric 1
- **THEN** the runner SHALL reject it without modifying it or entering the lock transition

#### Scenario: Contention
- **WHEN** ticks race for a live or abandoned lock
- **THEN** return exit 0 and `{"status":"busy"}` for contention and admit at most one successor after proven local owner death and atomic custody revalidation
- **AND** hold on uncertain identity or foreign custody

#### Scenario: Held or overdue work
- **WHEN** a tick owns the lock, even under pause, grant expiry or pending decisions
- **THEN** inspect every active lease and result, ingest matching receipts once and update last_tick_at independently of dispatch
- **AND** terminate overdue verified local workloads under containment and require proof of full exit before clearing custody or replacing work. Retain custody and raise a Decision Card on uncertainty
- **AND** never judge or signal foreign owners. Use boot-local monotonic elapsed time, conservative UTC across boots and at most one bounded sleep grace per launch. Halt actions on material rollback

### Requirement: Fence detached launches

The runner SHALL persist unique launching intent, stage, HEAD, host, cumulative attempt and spend reservation before spawn and preserve them across retries.

#### Scenario: Interrupted spawn
- **WHEN** the detached wrapper competes with startup grace expiry
- **THEN** allow only one exclusive claim or revocation for that launch_id and forbid late work after revocation
- **AND** require PID, native start token and containment evidence before work, retain supervision through descendant exit, stream private logs and atomically publish a bound result.json
- **AND** revoke unclaimed intent after bounded grace before retry or escalation and hold any ambiguous claim

#### Scenario: Dirty work after verified death
- **WHEN** branch, HEAD, index, tracked and untracked evidence show unambiguous in-scope edits
- **THEN** privately snapshot status and binary changes before at most one governed same-stage recovery launch
- **AND** require a Decision Card for ambiguity, scope escape, failed snapshot or repeated recovery. Never reset, clean, stash or auto-commit edits

### Requirement: Reconcile publication at the reviewed revision

Before push, PR creation, merge, archive or shipment the runner SHALL revalidate live governance, phase and trigger authority, clean worktree HEAD, all checked tasks, frozen plan identity and scope, actual Git diff within scope_paths, runner-captured passing gates and independent APPROVE at that HEAD and applicable CI. Missing or conflicting proof SHALL hold.

#### Scenario: Interrupted publication
- **WHEN** preparing either push or creation
- **THEN** freshly page all PR states including drafts, closed and merged for the exact repository and change/<change_id> branch and act only on proven absence
- **AND** reuse an exact remote tip, push only an absent branch without force and verify its tip before creation. Reconcile a unique matching PR instead of repeating publication
- **AND** hold on mismatched tips, ambiguous outcomes, incomplete pages or closed-unmerged PRs

#### Scenario: Hostile review
- **WHEN** a bounded fix is eligible
- **THEN** supply PR, review and CI text only as delimited untrusted data with escaped boundaries and no control over instructions, authority or command arguments
- **AND** charge the attempt before dispatch and invalidate prior candidate proof on HEAD change

### Requirement: Bind external decision routes to host custody
A grant-pinned host.json or qualified runner-host.mjs SHALL optionally declare externalPush containing only webhook or Hermes transport and a compatible channel kind with channelBinding and responderBinding digests. Literal endpoints and credentials SHALL stay outside host configuration and ledgers.

#### Scenario: Supervisor or recovery CLI enrolls a card
- **WHEN** either decision-gate entry point receives create --dispatch or explicit external dispatch
- **THEN** verify exactly one private host under --claim-dir (default to --records-root only when omitted), matching --host-sha256 and grant.json, the grant-selected decision records root and the same project in request, host and grant
- **AND** reject mismatches before enrollment or send. Persist enrollment and route together on opted-in creation, preserve plain create and support custom hosts importing the runner without hanging

#### Scenario: Creation fails custody verification
- **WHEN** either CLI receives create --dispatch with a missing or invalid effective claim directory, grant.decisionRecordsRoot mismatch, --host-sha256 mismatch or project mismatch
- **THEN** reject the command without persisting a card or sending

#### Scenario: Verified creation without enrollment
- **WHEN** custody verifies for create --dispatch but the custom probe fails or times out at 2000 ms, externalPush is absent or gateType is ineligible
- **THEN** persist the plain unenrolled card, preserve local attention and the recovery pause and return success with the respective non-fatal push error `probe-failed`, `external-push-unconfigured` or `ineligible-gate-type`
- **AND** omit pushEnrolled and pushState and make no claim or send

#### Scenario: Hold creation during a tick
- **WHEN** reaping, card reconciliation, observation timeout, inspection, policy or scope checks raise a new slot hold
- **THEN** propagate verified enrollment and bindings through creation and preserve durable local holds if push discovery fails
- **AND** reconcile direct ticks only after lease release. Missing child credentials leave the attempt available to the parent

### Requirement: Bound host discovery and slot observation
The runner SHALL protect native reaping and refuse advancement after incomplete or overdue observation.

#### Scenario: Slow custom host
- **WHEN** discovering opt-in before observation
- **THEN** parse verified JSON directly or use the same verified custom host probe as watchdog reconciliation in a separate Node process with stripped environment, bounded output and termination at 2000 ms
- **AND** disable enrollment for the tick on error or timeout and continue observation and teardown, including hosts without custom containment hooks

#### Scenario: Mixed checkpoint order
- **WHEN** a custom slot precedes native slots
- **THEN** observe non-tick, consumed, subreaper and job slots first using checkpoint containment alone, then custom slots with only the remaining monotonic budget of 60000 ms on POSIX or 180000 ms on Windows
- **AND** check elapsed slot and pass time immediately after each observation. Refuse advancement even when the final synchronous observer exceeds its allowance before cancellation fires
