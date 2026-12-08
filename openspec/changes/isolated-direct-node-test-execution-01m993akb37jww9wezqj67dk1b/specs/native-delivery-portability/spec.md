## ADDED Requirements

### Requirement: Isolated direct review test execution

Synthetic review and ledger fixtures SHALL support direct Node test execution on native platforms with private temporary storage and configuration discovery confined to synthetic data.

#### Scenario: An inherited temp directory has shared permissions

- **WHEN** a ledger fixture runs directly with an ordinary host temp directory
- **THEN** its scratch directory has owner-only access and passes the real ledger custody checks

#### Scenario: Temp is nested under a profile containing Grok configuration

- **WHEN** a synthetic Grok fixture runs directly with temp below a home containing a Grok configuration directory
- **THEN** synthetic runtime discovery completes without inspecting that profile's Grok directory
- **AND** unexpected Grok configuration inside the fixture still triggers the existing refusal
