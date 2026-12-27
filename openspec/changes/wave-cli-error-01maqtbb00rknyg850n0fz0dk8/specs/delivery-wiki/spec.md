## ADDED Requirements

### Requirement: Check active XDG storage before dispatch

On POSIX, wiki readiness SHALL check existing active XDG state and cache base directories for mode 0700 without changing the filesystem or exposing private paths.

#### Scenario: An active base permits group access

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME selects a directory at 0775
- **THEN** env-probe reports a pending action and doctor fails readiness before dispatch
- **AND** each identifies the affected variable, observed mode and required 0700 mode

#### Scenario: Permissions cannot be verified

- **WHEN** an active base is a link, a non-directory or inaccessible
- **THEN** readiness reports the variable as unverifiable and blocks dispatch without following the link or printing raw errors

#### Scenario: Relative XDG value

- **WHEN** either XDG_STATE_HOME or XDG_CACHE_HOME is set to `relative/dir` on POSIX
- **THEN** readiness treats that value as inactive and retains the home fallback without inspecting the relative path
- **AND** an unsafe active absolute base for the other variable still blocks dispatch

#### Scenario: Existing private bases and inactive settings

- **WHEN** existing active bases have mode 0700
- **THEN** this check passes and all other readiness checks still apply
- **AND** Windows, unset or empty variables, absent bases and variables superseded by explicit delivery roots introduce no new permission failure

### Requirement: Explain archive dependencies at closeout

Wiki closeout guidance SHALL describe how to make the archive tool's YAML dependency available in a linked worktree.

#### Scenario: Primary dependencies are available

- **WHEN** the operator prepares an archive worktree
- **THEN** the guide explains automatic linking and explicit `--link-node-modules` without prescribing `--no-link-node-modules` for scope checks
