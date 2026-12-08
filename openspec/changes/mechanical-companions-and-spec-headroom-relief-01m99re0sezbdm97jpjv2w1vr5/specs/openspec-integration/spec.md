## MODIFIED Requirements

### Requirement: Bounded mechanical companions
Allow only declared scoped-package mechanical edits. Root AGENTS.md SHALL list wiki-delivery-sync version-pin companions.
#### Scenario: Required companion
- WHEN a scoped skill needs an allowlisted version or inventory update
- THEN preflight names the exact assertion and checks old/new values against package metadata
#### Scenario: Unauthorized drift
- WHEN an edit is unrelated or substantive outside scope
- THEN delivery stops for renewed authority
