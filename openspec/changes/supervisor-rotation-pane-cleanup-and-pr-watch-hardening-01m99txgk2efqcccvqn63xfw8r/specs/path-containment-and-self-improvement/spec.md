## ADDED Requirements

### Requirement: Ownership-bound Supervisor pane retirement

For qualified Orca and Herdr rotation, the playbook SHALL close verified stale Supervisor panes in the wiki workspace by default after verifying live successor turn startup, exact prompt ingestion and focus. The private prompt SHALL pass `prior_supervisor_handle` for successor-led retirement on boot. Cleanup SHALL verify Supervisor and native agent identity and preserve active Drivers, unrelated shells and panes with uncertain ownership or workspace.

#### Scenario: A focused successor takes custody

- **WHEN** a visible successor pane has started a live turn, ingested the bound prompt and received verified focus
- **THEN** the Supervisor closes only verified stale Supervisor panes in that wiki workspace
- **AND** the successor retires the verified predecessor identified by `prior_supervisor_handle`

#### Scenario: Startup or pane identity is uncertain

- **WHEN** successor startup, prompt ingestion, focus or the candidate pane's identity and wiki workspace cannot be verified
- **THEN** the Supervisor leaves the affected pane open

### Requirement: Sequential publication and targeted Driver checks

For sequential wave publication, the playbook SHALL require the next unpublished sibling candidate to be rebased or fast-forwarded onto the freshly verified `origin/main` after the preceding PR merges and before first push. Drivers SHALL run the phase brief's targeted local checks, including affected Node test suites, candidate verification and the build, leaving the full three-OS parallel shard matrix to CI.

#### Scenario: A preceding sibling PR merges

- **WHEN** an authorized Driver prepares the second or a later sibling candidate for first publication
- **THEN** the Driver updates the unpublished candidate against the verified target and renews the applicable exact-head checks and review before any push

#### Scenario: A Driver verifies a candidate locally

- **WHEN** the Driver reaches the fast-gate boundary
- **THEN** the Driver runs the targeted suites, candidate check, build and any other required phase gates
- **AND** CI runs the full parallel shard matrix
