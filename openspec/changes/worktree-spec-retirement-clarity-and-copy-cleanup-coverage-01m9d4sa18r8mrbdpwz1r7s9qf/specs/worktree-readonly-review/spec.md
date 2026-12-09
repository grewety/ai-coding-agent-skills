## MODIFIED Requirements

### Requirement: Isolated worktree dependencies

The lifecycle CLI SHALL support `create --copy-node-modules` as a mode mutually exclusive with either explicit dependency link option. Copying SHALL use a real primary `node_modules` directory and rebase eligible links. Copied links SHALL resolve within the copy. Dangling or escaping source links SHALL prevent copying before worktree or branch creation. Existing link and skip modes SHALL retain their behavior. Retirement in link or copy-removal mode SHALL check the primary YAML package witness.

#### Scenario: Make an isolated dependency copy

- **WHEN** a caller creates a worktree with `--copy-node-modules` and an eligible source directory
- **THEN** the CLI creates a local copy with contained links targeting copied entries
- **AND** JSON reports `copiedNodeModules: true` and `linkedNodeModules: false`

#### Scenario: Reject conflicting modes

- **WHEN** the caller combines copy mode with `--link-node-modules` or `--no-link-node-modules`
- **THEN** the CLI reports a usage error before creating a worktree

#### Scenario: Refuse a dangling or escaping source link

- **WHEN** the primary dependency tree contains a dangling link or a link that resolves outside that tree
- **THEN** the CLI rejects the copy request before creating the worktree or branch

#### Scenario: Report a staged copy failure

- **WHEN** dependency copying fails after Git creates the worktree and branch
- **THEN** the CLI removes its partial staging directory and identifies the worktree, branch, and copy failure
- **AND** the CLI reports the staging path and cleanup error if cleanup cannot safely complete

#### Scenario: Retire a worktree with local dependencies

- **WHEN** `retire --remove-copied-node-modules` targets an otherwise eligible worktree with a real, untracked `node_modules` directory
- **THEN** the CLI checks the directory and its links for containment within the worktree before removing the directory
- **AND** primary dependencies retain their contents

#### Scenario: Retire with a dependency link to another worktree path

- **WHEN** an otherwise eligible local dependency directory contains a link that resolves inside the same worktree outside `node_modules`
- **THEN** the CLI accepts the link and unlinks it before recursively removing the local dependency directory

#### Scenario: Refuse unsafe local dependency removal

- **WHEN** a real dependency directory is present without removal opt-in, is tracked, or contains dangling or escaping links
- **THEN** the CLI refuses retirement before removing dependencies

#### Scenario: Verify the primary package witness

- **WHEN** retirement proceeds with a primary dependency directory present, including in copy-removal mode
- **THEN** the CLI requires a valid primary YAML package manifest before removing anything
- **AND** it reports retirement success only after the primary manifest witness matches its initial value
