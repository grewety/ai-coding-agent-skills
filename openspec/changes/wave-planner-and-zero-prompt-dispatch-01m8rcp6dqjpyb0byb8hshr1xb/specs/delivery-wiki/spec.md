## ADDED Requirements

### Requirement: Read-only wave recommendations

The wiki runtime SHALL provide a deterministic `wave-plan` command with project, maximum driver count, JSON, prompt and help options. It SHALL analyze open next briefs, dependencies and pairwise overlap checks, and project parallel companions, and report promotable wiki later observations separately. It SHALL propose maximal safe disjoint waves bounded by the driver limit, with stable priority ordering and explicit blockers. It SHALL NOT mutate briefs, Git state or issues.

#### Scenario: Safe parallel wave

- **WHEN** eligible next briefs have complete metadata, satisfied dependencies and every selected pair passes overlap-check
- **THEN** the command recommends a deterministic maximal wave within the driver limit and identifies the separate wiki observation track

#### Scenario: Unsafe or incomplete inputs

- **WHEN** at least one brief is eligible and no pair is safely disjoint or scope or dependency metadata is incomplete
- **THEN** option 1 recommends the highest-priority eligible sequential brief and reports the exact overlap or missing field without guessing

#### Scenario: No eligible brief

- **WHEN** the next lane is empty or every next brief is blocked
- **THEN** the command returns an empty recommendation and the reason no brief is eligible

#### Scenario: Unmet dependency

- **WHEN** a brief has an unmet dependency or a dependency relationship with another proposed Driver
- **THEN** the command does not recommend their concurrent launch and explains the blocker

#### Scenario: Read-only operation

- **WHEN** any supported output or help mode runs, including an error
- **THEN** briefs, Git state and issues remain unchanged
