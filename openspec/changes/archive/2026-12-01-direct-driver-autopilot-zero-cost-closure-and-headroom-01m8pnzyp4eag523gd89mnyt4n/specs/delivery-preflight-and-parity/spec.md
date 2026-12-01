## ADDED Requirements

### Requirement: Mechanical companion preflight
Planning preflight SHALL identify exact package-version and file-inventory assertions for scoped skill packages and admit only repository-declared mechanical companions.

#### Scenario: Scoped version update
- **WHEN** a scoped skill package requires a declared version or inventory companion
- **THEN** preflight reports the exact affected assertions and permits only mechanical edits within the declared companion set.

#### Scenario: Product scope expansion
- **WHEN** a product script, reference or test outside approved scope is changed without an authorized mechanical basis
- **THEN** preflight reports scope drift and stops.

### Requirement: Reviewed candidate rebase proof
Finish readiness SHALL preserve exact original review provenance and require exact successor gates and verified patch comparison before accepting a reviewed candidate rebased onto the target.

#### Scenario: Patch-identical clean rebase
- **WHEN** verified ancestry and range comparison prove no changed code hunks and exact successor gates pass
- **THEN** readiness may carry the accepted review without a new paid packet.

#### Scenario: Mechanical union merge
- **WHEN** the only changed hunks are authorized mechanical companion union merges
- **THEN** readiness requires at most one independently accepted targeted delta review and exact successor gates.

#### Scenario: Unproven rebase
- **WHEN** ancestry, scope, comparison or successor gate evidence is missing or other changes occur
- **THEN** review inheritance is refused.
