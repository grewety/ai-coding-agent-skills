## ADDED Requirements

### Requirement: Private portfolio scheduling
Opt-in portfolio planning SHALL rank eligible repositories by urgency, loop priority and dispatch staleness, preserve same-repo overlap checks and enforce a global cap. Private rolling budgets warn or pause, and consecutive failures quarantine briefs or projects until reset or pass.
#### Scenario: An affected project is isolated
- WHEN a project ledger is corrupt, paused or quarantined
- THEN exclude affected work and continue planning healthy repositories without writing state.
