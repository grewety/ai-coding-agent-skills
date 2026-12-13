## ADDED Requirements

### Requirement: External OpenSpec evidence
The wiki SHALL resolve a portable store ID through a verified private root or a unique local registry entry. It SHALL reject conflicting identities, linked paths and stores inside the product or vault.

#### Scenario: Fork work starts before planning
- **WHEN** a verified worktree has no corresponding change in the external store
- **THEN** the wiki accepts the missing change and reports the reciprocal pointer as inapplicable without writing product files

#### Scenario: Planning evidence exists
- **WHEN** a project selects an external store
- **THEN** overlap and readiness use store proposals and specs, headroom measures store specs, and product paths still use the checkout

#### Scenario: Ordinary repository
- **WHEN** a matching in-repo worktree lacks its change
- **THEN** overlap checks still report the missing directory
