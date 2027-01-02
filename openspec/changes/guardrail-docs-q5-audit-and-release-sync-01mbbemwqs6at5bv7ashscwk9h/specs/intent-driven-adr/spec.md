## MODIFIED Requirements

### Requirement: Compatibility and distribution limits
The change SHALL preserve existing workflows and fit established distribution constraints.

#### Scenario: Package and schema remain compatible
- WHEN packages and tests are built
- THEN this repository remains `spec-driven`, existing frozen plans retain their policy, and shared inventory copies remain synchronized
- AND delivery contains at most 150 files, `change-guard.mjs` at most 120,000 bytes, and `openspec-integration/spec.md` at most 100,000 bytes under the shared policy
- AND packaging and current installation and workflow documentation reflect the resulting package
