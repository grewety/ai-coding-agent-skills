## ADDED Requirements

### Requirement: Safe linked worktree lifecycle

The repository worktree CLI SHALL create a linked checkout from a clean primary Git checkout and SHALL retire only a clean registered linked checkout. When linking shared dependencies, the CLI SHALL use a native directory link and SHALL remove only that link before Git removes the checkout.

#### Scenario: A linked checkout retires

- **WHEN** a clean registered checkout contains the expected dependency link
- **THEN** the CLI removes the link without traversing it, removes the worktree without force, and verifies the primary YAML package remains intact

#### Scenario: Dependency link removal cannot be verified

- **WHEN** the dependency path is a real directory, points outside the expected target, or remains after unlink
- **THEN** the CLI exits unsuccessfully before Git removes the worktree

### Requirement: Validated OpenSpec archive output

The repository archive CLI SHALL support one or more active change IDs, check that Git changes are scoped to OpenSpec, and validate the resulting OpenSpec tree and its repository metadata.

#### Scenario: A capability is newly promoted

- **WHEN** archive creates a current spec without frontmatter or with a missing or generated placeholder purpose
- **THEN** the CLI adds the missing required metadata or purpose without changing valid frontmatter or archived artifacts

#### Scenario: Archive output exceeds its scope or size limit

- **WHEN** a diff path falls outside OpenSpec or a touched current spec exceeds 45,000 bytes
- **THEN** the CLI exits unsuccessfully without reporting successful validation
