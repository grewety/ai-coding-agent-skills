## ADDED Requirements

### Requirement: Complete wiki runtime across domain splits

The wiki skill, plugin, npm CLI and starter vault SHALL include the host probe, document hygiene and contribution evidence helpers with their callers. The original entry points SHALL preserve their exports, CLI behavior and admission safeguards.

#### Scenario: Portable runtime loads independently

- **WHEN** a consumer loads the checker, environment probe or contribution intake from a distributed runtime
- **THEN** all three helpers resolve inside that runtime and the existing commands and imports remain usable

#### Scenario: Upgrade from a complete earlier inventory

- **WHEN** the operator previews and confirms an upgrade from the complete pre-split runtime
- **THEN** the vault installs all three helpers and records their hashes in runtime ownership while preserving unmanaged files

#### Scenario: Ambiguous ownership

- **WHEN** an upgrade encounters a partial helper inventory or an unowned file at a new helper path
- **THEN** the upgrade refuses replacement and preserves the existing runtime and manifest

#### Scenario: Admission checks the installed verifier

- **WHEN** only `wiki-contribution-verify.mjs` changes after the operator pins the wiki scripts
- **THEN** admission rejects the directory digest mismatch even though the intake module digest still matches

#### Scenario: Upgrade identifies existing hygiene rules

- **WHEN** a verified vault declares a rule only in `wiki-check-hygiene.mjs`
- **THEN** the upgrade preview recognizes the existing rule without executing vault code
