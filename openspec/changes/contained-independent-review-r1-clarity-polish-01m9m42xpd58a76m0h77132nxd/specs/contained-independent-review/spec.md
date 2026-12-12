## MODIFIED Requirements

### Requirement: Pinned bounded reviewer fallback
Reviewer SHALL permit pinned fallback, verify receipts against pinned model that ran each packet and enforce original grant/ledger.
#### Scenario: Eligible upstream failure
- **WHEN** pinned `agy` primary `claude-opus-5-5-medium` has verified overload/rate limiting/model unavailability
- **THEN** retry may use pinned `gemini-4-carbon-medium` within original reservation/packet bounds
#### Scenario: Ineligible fallback
- **WHEN** receipt names neither pinned model or failure is ineligible
- **THEN** deny fallback or receipt acceptance

### Requirement: Windows reviewer launch paths

Worktree launcher and native supervisor SHALL share Windows cwd and client executable path handling.

#### Scenario: Select a Windows working directory

- **WHEN** a reviewer launches in a Windows working directory
- **THEN** a directory below 259 characters stays plain
- **AND** a longer drive or UNC path uses its extended-length form

#### Scenario: Preserve a Windows batch executable

- **WHEN** a Windows reviewer executable ends in a CMD or BAT extension with optional trailing periods or whitespace
- **THEN** launch passes plain executable path as spelled
