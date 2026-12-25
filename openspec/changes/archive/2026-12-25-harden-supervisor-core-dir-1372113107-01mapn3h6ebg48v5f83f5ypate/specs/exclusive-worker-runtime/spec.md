# Spec Delta

## ADDED Requirements

### Requirement: Supervisor directory and spawn intent validation

The supervisor SHALL accept only absolute, normalized string directory paths equal to their strict real path and free of ASCII controls including DEL. It SHALL verify the complete spawn intent against the caller's SHA-256 digest. It SHALL omit hardcoded root containment because hosts configure `recordsRoot` independently and tests use temporary directories.

#### Scenario: Windows Core directory substitution

- **WHEN** Windows Core accepts a directory
- **THEN** it SHALL snapshot a non-reparse directory with lstat and require the same directory identity and type without reparse attributes before each read of `core-spawn.json`, `core-request.json` or `core-cancel.json` and immediately before renaming the settlement to `core-settlement.json`
- **AND** it SHALL reject the affected operation if verification fails.

#### Scenario: POSIX spawn file admission

- **WHEN** POSIX opens `spawn.json` or `core-spawn.json` relative to the verified directory descriptor
- **THEN** it SHALL open read-only, nonblocking and without following links, require a regular file with one link and a size of at most 1 MiB via fstat, and read at most 1 MiB plus one byte
- **AND** it SHALL reject any length mismatch before checking the digest.
