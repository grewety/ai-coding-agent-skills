## ADDED Requirements

### Requirement: Portable session rotation with verified terminal custody

The wiki skill, delivery operations plugin, npm CLI and starter vault SHALL supply session rotation with its adapter dependencies and preserve the existing exports, flags, results and exit codes.

#### Scenario: Isolated rotation entry point

- **WHEN** a consumer imports the installed entry point or runs a session check or rotation dry run without the source checkout
- **THEN** the adapter resolves locally and the operation preserves its existing output without launching or closing a terminal

#### Scenario: Upgrade with known ownership

- **WHEN** a vault with a complete previously supported runtime previews and confirms an upgrade with the new adapter path absent
- **THEN** preview leaves the vault unchanged and confirmation installs and hashes the adapter while preserving unmanaged files

#### Scenario: Unsafe replacement

- **WHEN** ownership is ambiguous or an unowned file occupies the adapter path
- **THEN** upgrade refuses replacement and preserves the runtime, occupant and manifest

#### Scenario: Unverified successor

- **WHEN** Core, standalone Herdr or Orca cannot establish the required successor evidence
- **THEN** rotation withholds permission to retire the predecessor and leaves unrelated terminals intact

#### Scenario: Verified Core handoff

- **WHEN** the direct successor proves an active turn in the verified space and all rotation guards still pass
- **THEN** the caller receives the verified result and optional cleanup excludes the caller, successor and unrelated terminals
