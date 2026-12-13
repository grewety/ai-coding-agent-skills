## MODIFIED Requirements

### Requirement: Supervisor installation evidence
The probe SHALL identify the effective npm or standalone OpenSpec using local version evidence and keep personal worksets outside delivery authority.

#### Scenario: Offline version check
- **WHEN** the Supervisor checks an installation
- **THEN** prefer version --json, allow strict --version fallback for unsupported commands, enforce at least 2.4.1 and any higher project minimum, and require explicit online authority for --check.

#### Scenario: Personal workset
- **WHEN** a workset includes a repository or external store
- **THEN** preserve approved worksetRoots, independently verify linked checkout custody and store binding, and exclude private member paths from shared evidence.

#### Scenario: External store
- WHEN probing a product with a separate store
- THEN use store AGENTS.md only on product ENOENT and preview in the store only if local openspec/ is absent. Reject unsafe policy or invalid or duplicate pins

#### Scenario: Readiness prompt
- WHEN update preview asks
- THEN block unless the sole note is legacy-artifacts, changes and failures are empty, global changes absent or empty and all legacy artifacts are verified tracked .windsurf/workflows/openspec-*.md pointers to local skills/.../SKILL.md via bounded, link-free regular files inside the checkout
