## ADDED Requirements

### Requirement: Cross-host bundle discovery and routing

The distribution SHALL expose core-only portable, Codex and Cursor selectors and mirror all four Claude bundle names, versions and ordered canonical paths in the Codex and Cursor catalogs. Workspace routes SHALL point to canonical skill files without copying instructions or granting execution authority.

#### Scenario: Catalog parity

- **WHEN** a bundle version or skill selection changes
- **THEN** parity tests fail until the corresponding catalogs and affected root selectors match and optional packages remain outside core

#### Scenario: Workspace discovery

- **WHEN** a Cursor, Windsurf or Copilot pointer is checked
- **THEN** it resolves its intended canonical skill files and keeps optional operations subject to explicit opt-in

#### Scenario: Host ignores selection

- **WHEN** a client cannot honor an explicit selection
- **THEN** the installation guide directs users to isolated packages and distinguishes host delegation from qualified independent review
