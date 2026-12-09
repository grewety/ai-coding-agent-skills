## ADDED Requirements

### Requirement: Optional workspace onboarding

The wiki runtime SHALL report bounded read-only Orca and Herdr observations and product worktree policy in the version 1 environment inventory. Workspace setup SHALL require operator opt-in and separate target confirmation.

#### Scenario: An optional runtime is unavailable

- **WHEN** an optional runtime is absent, offline or inaccessible
- **THEN** the probe still reports vault and project evidence without changing runtime state

#### Scenario: An operator chooses workspace setup

- **WHEN** the operator opts in after reviewing private bindings
- **THEN** guidance keeps the wiki on its primary checkout and previews each product's owner and hook before any target change
