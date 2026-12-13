## ADDED Requirements

### Requirement: Cross-host bundle discovery and routing

The distribution SHALL expose core-only portable, Codex and Cursor selectors and advertise only `openspec-development` in the Codex and Cursor catalogs with the Claude core version and ordered canonical paths. The Claude catalog SHALL retain all four discrete bundles. Workspace routes SHALL point to canonical skill files without copying instructions or granting execution authority.

#### Scenario: Catalog parity

- **WHEN** the core version or skill selection changes or an optional alias appears in a single-root catalog
- **THEN** parity tests fail until both single-root catalogs and all root selectors match only Claude core

#### Scenario: Workspace discovery

- **WHEN** a Cursor, Windsurf or Copilot pointer is checked
- **THEN** it resolves its intended canonical skill files and keeps optional operations subject to explicit opt-in

#### Scenario: Host ignores selection

- **WHEN** a client cannot honor an explicit selection
- **THEN** the guide directs Codex and Cursor users to explicit package directories or supported bundle ZIPs for optional skills and distinguishes host delegation from qualified independent review
