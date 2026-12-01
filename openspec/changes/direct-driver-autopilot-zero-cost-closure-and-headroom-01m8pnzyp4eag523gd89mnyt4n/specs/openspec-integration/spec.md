## ADDED Requirements

### Requirement: Direct Driver and prospective policy
The system SHALL distinguish the Operator, optional Supervisor, Driver and independent Reviewer, and apply new proposal policy only from a verified integrated parent.

#### Scenario: Direct work under adopting parent
- **WHEN** a later change is authorized under the adopting parent without exclusive worker mode
- **THEN** the Driver may perform bounded plan, implementation, tests, documentation, task and Git work while review remains independent and read-only.

#### Scenario: Earlier plan
- **WHEN** a change was approved under an earlier parent
- **THEN** its original policy and authority remain in force.

### Requirement: Bounded mechanical companions
The system SHALL allow only verified mechanical version, inventory and DOX companions declared by the repository when affected skill packages are in scope, and reject substantive or unrelated changes outside approved scope.

#### Scenario: Required companion
- **WHEN** a scoped skill change requires an allowlisted version or inventory update
- **THEN** planning preflight identifies exact affected assertions and accepts only verified mechanical companion edits.

#### Scenario: Unauthorized drift
- **WHEN** an edit is unrelated or substantive beyond the approved contract
- **THEN** delivery stops for renewed authority.

### Requirement: Prospective review budget defaults
The adopting policy SHALL set a $30 review ceiling, at most 12 reviews and 10 packets, subject to tighter grants and retained spend reservations.

#### Scenario: Tighter grant
- **WHEN** the current operator grant sets a lower limit
- **THEN** the lower limit governs all launches and settlement.

## REMOVED Requirements

### Requirement: Prospective proposal-to-freeze adoption
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Bound short approval decisions
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Integrated opt-in for bounded approach review
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Fixed independent approach review and retained finding history
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Charter-based approach acceptance
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Finite routine planning corrections
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Explicit Goal-First adoption
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Bounded Goal Contract
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Goal alignment and correction
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Brief-bound local continuation
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Content-addressed Goal Contract approval
**Reason**: Relocated without loss to `openspec-planning-and-freeze`.
**Migration**: Read the same requirement in `openspec-planning-and-freeze`.

### Requirement: Bounded protected closeout resume
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Retire verified worktrees across resumed runs
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Separate post-release skill sync
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Finish readiness for current specs
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Standing zero-cost finish triggers
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Bundled finish trigger reservations
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Verified post-review PR-fix lineage
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Bounded finish remediation
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.

### Requirement: Distinguish duplicate check runs
**Reason**: Relocated without loss to `openspec-protected-finish`.
**Migration**: Read the same requirement in `openspec-protected-finish`.
