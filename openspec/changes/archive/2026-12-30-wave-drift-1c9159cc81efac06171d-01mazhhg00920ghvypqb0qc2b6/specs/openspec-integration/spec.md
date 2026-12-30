## MODIFIED Requirements

### Requirement: Isolated package choice

The distribution SHALL ship four isolated bundles containing nine canonical skills, each in exactly one bundle. Orchestration and delivery operations remain separate opt-ins. Intent-driven testing requires explicit adoption by the target project. Existing bundles SHALL gain no prerequisites, selections, activation or second-phase skills.

#### Scenario: Complete package inventory

- **WHEN** the distribution builds full ZIPs and endpoints at canonical versions
- **THEN** the byte-identical OpenSpec ZIP for `openspec-development` contains only `openspec-delivery`, `openspec-next`, `git-commit-message` and `capability-wireframes`
- **AND** `autonomous-orchestration` contains only `autonomous-implementation-review`
- **AND** `delivery-operations` contains only `release-train-supervisor` and `wiki-delivery-sync`
- **AND** `intent-driven-testing` contains only `openspec-spec-as-source` and `test-driven-development`
- **AND** version bumps stay synchronized across marketplace, metadata, tests and documentation
