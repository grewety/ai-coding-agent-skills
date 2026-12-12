## MODIFIED Requirements

### Requirement: Explicit workflow authority
Package MUST honor adopted scope. Install grants no authority; no parallel CAP/CHG trackers.
#### Scenario: Planning and delivery boundaries
- WHEN legacy skills/records
- THEN keep
- WHEN planning-only
- THEN isolate scaffolds per plan-commit policy. Separate executor/task/publish/integrate grants
#### Scenario: Router chaining
- WHEN router/opt-in Lifecycle Actions advise/run
- THEN no Git/GitHub/ticket/spend/publish grant. ULIDs/charter-v1 review/frozen approval/Driver-only task+Git writes. Separate `/openspec-delivery finish` to archive. Name missing skills, block dependents
#### Scenario: Optional presets and dedicated checkouts
- WHEN a project opts into OpenSpec 2.4.0 presets or dedicated stores
- THEN require operator-reviewed preset pins and reject older clients that silently ignore links. Preset rules and actions grant no Git, GitHub, ticket, spend or publication authority
- AND isolate parallel work only with verified bindings. Stop on broken store configuration and keep repository `tasks.md` authoritative with Driver-only task and Git writes
#### Scenario: Non-interactive update preview
- WHEN automation inspects `openspec update --dry-run --json`
- THEN require boolean `asks` to indicate whether interactive update would prompt. Preview grants no writes
