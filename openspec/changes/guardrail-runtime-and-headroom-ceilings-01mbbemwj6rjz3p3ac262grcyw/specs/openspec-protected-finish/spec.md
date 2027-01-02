## MODIFIED Requirements

### Requirement: Validated OpenSpec archive output

The repository archive CLI SHALL support one or more active change IDs, check that Git changes are scoped to OpenSpec, and validate the resulting OpenSpec tree and its repository metadata.

#### Scenario: A capability is newly promoted

- **WHEN** archive creates a current spec without frontmatter or with a missing or generated placeholder purpose
- **THEN** the CLI adds the missing required metadata or purpose without changing valid frontmatter or archived artifacts

#### Scenario: Archive output exceeds its scope or size limit

- **WHEN** a diff path falls outside OpenSpec or a touched current spec exceeds the shared 100,000-byte ceiling before or after metadata repair
- **THEN** the CLI exits unsuccessfully without reporting successful validation

#### Scenario: Preserve room for acceptance scenarios
- **WHEN** a valid touched spec measures 45,000 or 100,000 UTF-8 bytes before or after repair
- **THEN** archive SHALL continue validation and, once validation succeeds, emit one plain-text warning line to `stderr` per affected spec in text mode while keeping existing `--json` `stdout` keys unchanged (reporting structured `warnings` only on `--json` success, and keeping `--json` `stderr` purely valid `{ ok: false, error }` JSON on failure without pre-failure plain-text warnings). A repair that would produce 100,001 bytes SHALL fail before writing the oversized repair.
