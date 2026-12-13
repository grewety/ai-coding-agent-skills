## ADDED Requirements

### Requirement: Offline OpenSpec 2.4 inspection
The wiki SHALL preserve nested capability identity, verify drift against the governing Git revisions and inspect planning declarations without fetching presets or executing actions.

#### Scenario: Audit a shipped change
- **WHEN** a wave uses a separate planning checkout
- **THEN** requests bind the clean store revision for archived and current specs and the product revision for code
- **AND** missing specs require committed retirement and removal evidence

#### Scenario: Inspect planning scope
- **WHEN** a scaffold or custom schema lacks a root proposal
- **THEN** valid schema or preset metadata permits nested artifact discovery
- **AND** readiness reports invalid metadata, skipped specs with deltas, invalid or unlinked presets and nested change namespaces

#### Scenario: Review automation
- **WHEN** lifecycle declarations are present
- **THEN** offline reports expose a deterministic digest for valid definitions and flag invalid configuration
- **AND** readiness flags automatic triggers without explicit trust
