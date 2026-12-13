# Spec Delta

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
- WHEN a project opts into OpenSpec 2.4.1 presets or dedicated stores
- THEN require operator-reviewed preset pins and reject older clients that silently ignore links. Preset rules and actions grant no Git, GitHub, ticket, spend or publication authority
- AND isolate parallel work only with verified bindings. Stop on broken store configuration and keep repository `tasks.md` authoritative with Driver-only task and Git writes
#### Scenario: Non-interactive update preview
- WHEN automation inspects `openspec update --dry-run --json`
- THEN require boolean `asks` to indicate whether interactive update would prompt. Preview grants no writes

### Requirement: OpenSpec 2.4.1 project configuration
The repository SHALL validate project skill placement, operation guidance and Copilot settings separately from change metadata and document safe setup on Node 22.20.0+ with a 2.4.1 CLI floor.

#### Scenario: Project settings
- **WHEN** a project declares skillsScope, operations or githubCopilot
- **THEN** validation accepts project or global placement, optional string lists for apply and archive guidance and optional boolean cloudAgent, rejecting invalid values

#### Scenario: Freshness inspection
- **WHEN** a Driver checks skill freshness
- **THEN** the Driver inspects update dry-run output and stops on prompts, failures, unverifiable files or global edits without automatically forcing init or update
