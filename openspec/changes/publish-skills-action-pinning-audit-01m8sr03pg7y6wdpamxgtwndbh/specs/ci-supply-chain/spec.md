## MODIFIED Requirements

### Requirement: Immutable action references

Every workflow file under `.github/workflows/` with a `.yml` or `.yaml` extension SHALL pin each third-party action or reusable workflow reference to a verified, full 40-character lowercase hexadecimal commit SHA and retain its major-version comment. Local references remain supported.

#### Scenario: All workflow files are checked

- **WHEN** the workflow checks in `npm test` inspect the workflow directory
- **THEN** every `.yml` and `.yaml` workflow is checked, including newly added files and the Pages workflow
- **AND** every external step or reusable workflow reference passes the full-SHA policy

#### Scenario: Both committed workflows use pinned actions

- **WHEN** the workflow checks in `npm test` inspect the committed workflow YAML
- **THEN** every third-party action passes the full-SHA policy

#### Scenario: A mutable or malformed reference is proposed

- **WHEN** a representative workflow fixture uses a tag, branch, abbreviated hash, or malformed full hash for an external reference
- **THEN** the same workflow check used on the committed workflows rejects that reference

#### Scenario: Local references remain usable

- **WHEN** a workflow uses a local action or reusable workflow reference
- **THEN** the external SHA requirement does not reject that local reference
