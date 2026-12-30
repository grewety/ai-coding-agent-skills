## MODIFIED Requirements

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

### Requirement: Validate pinned evidence during watchdog operations

Watchdog enrollment, binding, permits, patrol and recovery SHALL share the resolver, enforce policy_required and halt on host or evidence drift.

#### Scenario: Watchdog observes a mid-wave edit

- **WHEN** future policy, template or pipeline inputs change
- **THEN** check frozen composite approval and fingerprints. Apply edits only to the next wave

### Requirement: Bind and propagate the enrolled configuration root

Enrollment and wave inputs SHALL bind validated canonical global_config_root.

#### Scenario: Scheduler resumes an overridden root

- **WHEN** the scheduler lacks the enrollment override
- **THEN** patrol passes --global-config-root to tick and internalEnvironment forwards OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT so children check identical policy and approval

### Requirement: Preview user timers without installing them

Watchdog --install-service SHALL retain all previews without execution. Render one registry patrol per minute using absolute paths and separate arguments for bounded tick --once per eligible project.

#### Scenario: Load and unload the macOS agent

- **WHEN** previewing ~/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist
- **THEN** use label com.openspec-delivery.wave-train-watchdog, integer StartInterval 60, RunAtLoad and AbandonProcessGroup true
- **AND** XML-escape ProgramArguments including spaces and ampersands, --registry and its path, --once and --json. Show user launchctl bootstrap and bootout separately

#### Scenario: Protect work across timer ticks

- **WHEN** previewing systemd --user and Windows Task Scheduler
- **THEN** specify KillMode=process and loginctl enable-linger guidance, enrolled-user overlap skip, Job Object containment and WSL2 wake guidance

### Requirement: Apply ceilings to runtime selections

Tick SHALL cap effort and timeout for every slot selection, including correction and retry stepEffort, effort profiles and recovery triageProfile.

#### Scenario: Runtime selection honors timeout

- **WHEN** correction or triage requests excess time
- **THEN** enforce the policy timeout ceiling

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

### Requirement: Preserve standalone pipeline compatibility

Tick SHALL preserve standalone compilation without global configuration or required policy.

#### Scenario: Standalone compatibility

- **WHEN** compiling standalone
- **THEN** keep effective output, legacy digest and host.pipelines behavior byte-identical

#### Scenario: Standalone failed terminal settlement

- **WHEN** a standalone slot fails terminally
- **THEN** require a Decision Card, operator parking, recap and claim settlement

### Requirement: Pin wave inputs and check live approvals

Tick SHALL read input bytes once at admission and freeze effective pipeline, options, composite approval and fingerprints for the wave. Each tick checkpoint and patrol SHALL reread disk approvals and halt actions on revocation, missing required policy or failed custody.

#### Scenario: Mid-wave approval revoked

- **WHEN** disk approval changes to revoked
- **THEN** halt before the next effect even with cached inputs

#### Scenario: Watchdog encounters missing required policy

- **WHEN** required policy disappears
- **THEN** patrol blocks actions without fallback

### Requirement: Propagate the pinned root to lifecycle children

Tick SHALL pass the pinned root to wave-train.mjs via --global-config-root and OPENSPEC_DELIVERY_GLOBAL_CONFIG_ROOT.

#### Scenario: Lifecycle commands consume the root option

- **WHEN** tick invokes claim-wave or close-wave
- **THEN** use the validated root and strip the option and value before wave-close.mjs

#### Scenario: CLI root overrides ambient root for lifecycle children

- **WHEN** the CLI pins A over ambient B
- **THEN** both children use A in argv and environment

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

## ADDED Requirements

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
