## ADDED Requirements

### Requirement: Offline portfolio observations
The wiki SHALL check pause, checkout, budgets and circuits before advising dispatch from eligible Next briefs. When idle it SHALL measure and deduplicate deterministic signals. Only an explicit bounded write MAY stage qualifying signals in Later. The digest SHALL render shipped identities, measured deltas, budgets, circuits and pending decisions without private text.

#### Scenario: An idle scheduler reads the heartbeat
- **WHEN** no eligible Next brief exists
- **THEN** the heartbeat reports a no-op, performs zero model calls and requires explicit online authority for network reads.

#### Scenario: An operator requests a digest
- **WHEN** daily or weekly observations are requested
- **THEN** the ledger renders to stdout and writes a dated vault log only with explicit write authority.
