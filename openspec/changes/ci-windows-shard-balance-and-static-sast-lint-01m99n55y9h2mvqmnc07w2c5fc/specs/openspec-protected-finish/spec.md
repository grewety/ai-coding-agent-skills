## MODIFIED Requirements

### Requirement: Safe linked worktree lifecycle

The repository worktree CLI SHALL create a linked checkout from a clean primary Git checkout and SHALL retire only a clean registered linked checkout. When linking shared dependencies, the CLI SHALL use a native directory link and SHALL remove only that link before Git removes the checkout. Normal branch deletion SHALL verify branch ancestry against the selected integration commit before unlinking dependencies or removing the worktree.

#### Scenario: A linked checkout retires

- **WHEN** a clean registered checkout contains the expected dependency link
- **THEN** the CLI removes the link without traversing it, removes the worktree without force, and verifies the primary YAML package remains intact

#### Scenario: Dependency link removal cannot be verified

- **WHEN** the dependency path is a real directory, points outside the expected target, or remains after unlink
- **THEN** the CLI exits unsuccessfully before Git removes the worktree

#### Scenario: The topic branch is absent from integration ancestry

- **WHEN** a retirement requests ordinary branch deletion and the integration commit does not contain the topic tip
- **THEN** the CLI preserves the branch, checkout and dependency link
- **AND** the error identifies the explicit force option for a verified squash merge
