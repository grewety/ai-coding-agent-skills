## ADDED Requirements

### Requirement: Root contributor instruction byte budget

The local candidate gate SHALL measure the regular repository root `AGENTS.md` in UTF-8 bytes under `byte_caps`. It SHALL warn from 30,720 through 32,768 bytes inclusive and fail above 32,768 bytes. It SHALL leave other byte checks in effect when the root file is absent.

#### Scenario: Minimal fixture omits root instructions

- **WHEN** a valid byte-cap fixture has no root `AGENTS.md`
- **THEN** the check emits no root diagnostic and continues checking the remaining files

#### Scenario: Root instructions are a non-regular entry

- **WHEN** root `AGENTS.md` exists as a symlink, directory or other non-regular entry
- **THEN** `byte_caps` SHALL fail with `AGENTS.md: expected a regular repository file` without following links

#### Scenario: Root below the warning threshold

- **WHEN** root instructions occupy fewer than 30,720 UTF-8 bytes, including exactly 30,719 bytes
- **THEN** the gate produces no warning or failure for this file

#### Scenario: Both warning boundaries remain valid

- **WHEN** an otherwise valid candidate has a root file of 30,720 or 32,768 UTF-8 bytes
- **THEN** the gate succeeds and includes one `byte_caps` warning for this file in `headroomAlerts`
- **AND** the message is `AGENTS.md: <size> bytes (headroom warning at 30720)` with the actual byte count

#### Scenario: Multibyte content exceeds the ceiling

- **WHEN** the root file occupies 32,769 UTF-8 bytes despite containing fewer than 32,768 JavaScript code units
- **THEN** the candidate fails `byte_caps` with `AGENTS.md: 32769/32768 bytes`
- **AND** no headroom warning is emitted for this file
