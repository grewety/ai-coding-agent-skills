# Bounded worker platform admission

## ADDED Requirements

### Requirement: Refuse non-Linux bounded worker execution

The Linux-backed bounded worker supervisor and foreground implementer runtime SHALL reject unsupported hosts before process launch or worker state creation. The refusal SHALL identify the unavailable supervision or unsupported host so an operator can select the Linux execution route.

#### Scenario: Valid execution inputs on an unsupported platform
- **WHEN** deterministic tests present otherwise valid inputs to each entry point on simulated `darwin` and `win32`
- **THEN** each rejects with its platform refusal diagnostic
- **AND** no worker process, evidence directory, claim, registry entry, or role slot is created.

#### Scenario: Linux lifecycle verification remains enabled
- **WHEN** the suite runs on Linux
- **THEN** it exercises existing process, resource and original-attempt settlement checks with their original assertions
- **AND** tests requiring Linux process metadata or the Linux supervisor are skipped with an explicit reason on unsupported hosts.
