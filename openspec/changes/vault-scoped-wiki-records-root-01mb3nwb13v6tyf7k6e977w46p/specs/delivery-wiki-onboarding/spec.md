## ADDED Requirements

### Requirement: Inspect and upgrade vault-local wiki records

Local env-probe SHALL expose one effective wiki entry and doctor SHALL distinguish unattributed state without changing the vault or moving evidence.

#### Scenario: Self row already configured
- **WHEN** env-probe runs with a private projects.wiki row
- **THEN** JSON shows the effective records root once for wiki with promotion policy and provenance intact, or an unavailable root with a diagnostic on invalid selection

#### Scenario: Legacy inventory
- **WHEN** doctor finds unattributed legacy wiki state independently of the scoped directory
- **THEN** emit one legacy-wiki-records-unattributed advisory without copying, merging or migrating active grants, locks or pins
- **AND** preserve healthy empty diagnostics when legacy state is absent

#### Scenario: Managed upgrade
- **WHEN** an operator previews and authorizes upgrade of an intact 1.50.0 runtime with 39 entries including wiki-pitfalls.mjs or the supported preceding 38-entry inventory
- **THEN** ownership verification accepts each exact predecessor and produces the same managed runtime as fresh installation
- **AND** unknown inventories or modified managed files remain protected and tracked scaffolds contain no private identity
