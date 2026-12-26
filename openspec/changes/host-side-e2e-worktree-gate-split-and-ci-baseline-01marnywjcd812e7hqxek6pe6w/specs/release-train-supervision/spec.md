## ADDED Requirements

### Requirement: Assign verification gates before integration

The Supervisor SHALL validate and format a two-tier manifest covering every declared project and change gate exactly once without relaxing sandbox or prompt safeguards.

#### Scenario: Mixed gate ownership
- **WHEN** a brief requires build, lint, typecheck, unit tests, static validation, Playwright E2E, visual WCAG checks and preview smoke tests
- **THEN** the Driver receives the first five as sandbox checks without loopback binds and the last three as Supervisor-only host checks
- **AND** the Supervisor runs host checks in parallel with independent review on the exact clean Driver worktree HEAD

#### Scenario: Unsafe or incomplete manifest
- **WHEN** a gate is omitted, duplicated, unknown, unsafe to render or requires a listener in the Driver tier
- **THEN** reject dispatch without issuing a trigger or widening workspace-write

#### Scenario: Fix before publication
- **WHEN** a required host result is absent, stale or unsuccessful
- **THEN** block push and merge
- **AND** bundle host E2E and WCAG failures with Stage 1 and Stage 2 independent review findings in one authorized pre-merge Driver fix turn
- **AND** after any revision change require fresh Driver gates, host passes and independent review for the new HEAD

### Requirement: Attribute CI failures to exact revisions

The Supervisor SHALL compare candidate and integrated results separately against reproducible evidence at the pinned base under equivalent gate conditions.

#### Scenario: Mixed failures
- **WHEN** either head has a new failing ID or changed or worsened failure, even among unchanged failures
- **THEN** block integration or further advancement regardless of scope, debt policy or total failure count

#### Scenario: Eligible existing defect
- **WHEN** the same test ID, spec path and line, failure signature and severity reproduce on the exact base outside scope_paths and policy permits deferral
- **THEN** require a briefs/later/ defect or explicit operator disposition identifying the base SHA, failing IDs and spec lines before deferral
- **AND** retain failures and mandatory gates. Debt permits completion only under adopted gate policy
- **AND** until main CI is green, block normal Refinery release and Wave-Train continuation. Logged operator abandonment ends only the claim

#### Scenario: Unproven exception
- **WHEN** a head failure overlaps scope, evidence is incomplete or incomparable, or permission or recorded disposition is missing
- **THEN** hold advancement without inferring debt from a red base job
