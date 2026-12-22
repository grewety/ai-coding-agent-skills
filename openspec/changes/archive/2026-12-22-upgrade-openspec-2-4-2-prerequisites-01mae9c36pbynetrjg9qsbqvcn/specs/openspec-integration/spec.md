## MODIFIED Requirements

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

### Requirement: Supervisor installation evidence
The probe SHALL identify the effective npm or standalone OpenSpec using local version evidence and keep personal worksets outside delivery authority.

#### Scenario: Offline version check
- **WHEN** the Supervisor checks an installation
- **THEN** prefer version --json, allow strict --version fallback for unsupported commands, enforce at least 2.4.2 and any higher project minimum, and require explicit online authority for --check.

#### Scenario: Personal workset
- **WHEN** a workset includes a repository or external store
- **THEN** preserve approved worksetRoots, independently verify linked checkout custody and store binding, and exclude private member paths from shared evidence.

#### Scenario: External store
- WHEN probing a product with a separate store
- THEN use store AGENTS.md only on product ENOENT and preview in the store only if local openspec/ is absent. Reject unsafe policy or invalid or duplicate pins

#### Scenario: Readiness prompt
- WHEN update preview asks
- THEN block unless 2.4.2 reports only legacy-artifacts, changes and failures are empty, global changes absent or empty and all legacy artifacts are verified tracked .windsurf/workflows/openspec-*.md pointers to local skills/.../SKILL.md via bounded, link-free regular files inside the checkout

## REMOVED Requirements

### Requirement: OpenSpec 2.4.1 project configuration
**Reason**: Raise the CLI floor and remove the version from the heading.
**Migration**: Use Project configuration with 2.4.2 or newer.

## ADDED Requirements

### Requirement: Project configuration
Validate placement, operations and Copilot apart from metadata. Setup docs SHALL require Node 22.20.0+ and CLI 2.4.2+.

#### Scenario: Project settings
- **WHEN** a project declares skillsScope, operations or githubCopilot
- **THEN** validation accepts project or global placement, optional string lists for apply and archive guidance and optional boolean cloudAgent, rejecting invalid values

#### Scenario: Freshness inspection
- **WHEN** a Driver checks skill freshness
- **THEN** the Driver inspects update dry-run output and stops on prompts, failures, unverifiable files or global edits without automatically forcing init or update

#### Scenario: Probe
- WHEN testing 2.4.2
- THEN verify all Explore and router files
