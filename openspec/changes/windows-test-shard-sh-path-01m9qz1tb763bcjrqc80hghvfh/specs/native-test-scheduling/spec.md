## ADDED Requirements

### Requirement: Windows shell discovery for native test children

The shard launcher and direct synchronous fixtures SHALL share a Windows PATH fallback for inherited environments. They SHALL preserve existing PATH entries and key casing, parent state, fixture bindings and shard assignments.

#### Scenario: Git supplies a missing shell
- **WHEN** a Windows shard child or direct fixture inherits a PATH containing Git for Windows but no resolvable `sh.exe`
- **THEN** the helper appends only missing Git directories that contain `sh.exe`, in the order `usr\bin` followed by `bin`
- **AND** a direct delivery operations fixture with additional bindings can run `sh` without the shard launcher

#### Scenario: Explicit tool isolation
- **WHEN** a fixture supplies a custom environment that removes, empties or replaces PATH to exclude the shell
- **THEN** the fixture retains that environment even if the replacement PATH exposes Git
- **AND** a missing shell remains observable as a spawn error

#### Scenario: No fallback needed or available
- **WHEN** a shell already resolves, no eligible Git shell exists, or the platform is outside Windows
- **THEN** shell discovery leaves the child environment unchanged
