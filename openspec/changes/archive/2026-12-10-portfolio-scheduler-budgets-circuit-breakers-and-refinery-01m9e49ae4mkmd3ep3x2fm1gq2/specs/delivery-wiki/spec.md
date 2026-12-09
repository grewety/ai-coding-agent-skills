## ADDED Requirements

### Requirement: Private portfolio scheduling
Portfolio planning SHALL rank urgency, loop priority and dispatch staleness, prioritizing only marked recovery for broken main CI. Count Now briefs in the global cap and preserve same-repo overlap checks. Private rolling budgets warn or pause. Consecutive failures quarantine work until reset or pass.
#### Scenario: An affected project is isolated
- WHEN a ledger is invalid or a project is paused or quarantined
- THEN exclude affected work and plan healthy repositories read-only.
