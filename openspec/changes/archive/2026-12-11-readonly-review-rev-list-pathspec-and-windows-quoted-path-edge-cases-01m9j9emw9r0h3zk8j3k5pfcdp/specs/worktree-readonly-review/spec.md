## MODIFIED Requirements

### Requirement: Default Claude OAuth refresh containment

The runner SHALL verify the canonical host profile, pass only allowed environment variables to the default refresh child, and wait for bounded child settlement on cancellation. It SHALL validate the optional refresh callback before credential handling.

#### Scenario: Check the profile before spawning

- **WHEN** preparing a default refresh for an expired file credential
- **THEN** the runner resolves the profile's real path, using the nearest existing ancestor when trailing components are absent
- **AND** it refuses to spawn if the requested or canonical profile is inside the review checkout or either Git metadata directory
- **AND** it passes the canonical profile as `CLAUDE_CONFIG_DIR`

#### Scenario: Forward the host environment

- **WHEN** starting the default refresh child
- **THEN** the runner allowlists the canonical profile, `HOME`, `USERPROFILE`, `APPDATA`, `LOCALAPPDATA`, `SystemRoot`, `PATH`, `TEMP`, `TMP`, uppercase and lowercase HTTP and HTTPS proxy and bypass variables, `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, and `SSL_CERT_DIR`
- **AND** forwarded paths are absolute and remain outside the review checkout and both Git metadata directories before and after canonical resolution
- **AND** the runner excludes unrelated variables, API keys, and OAuth token overrides

#### Scenario: Interpret quoted host search paths

- **WHEN** a Windows host PATH includes whole-entry quotes, internal quotes, or quoted semicolons
- **THEN** the runner splits at unquoted semicolons and removes matched quotes before checking lexical and canonical containment
- **AND** it keeps semicolons within accepted entries quoted when forwarding PATH and drops an entry with unmatched quotes
- **AND** on POSIX the runner treats quotes as literal path characters

#### Scenario: Validate the injected refresh option

- **WHEN** the runner receives a refresh option
- **THEN** it uses the default refresh for `undefined`, disables refresh for `null` or `false`, and accepts functions as callbacks
- **AND** other values cause a type error that omits the supplied value

#### Scenario: Settle a cancelled refresh

- **WHEN** the caller aborts or the ten-second deadline expires while the refresh child is running
- **THEN** the runner sends `SIGKILL` and waits for child exit or close for at most one more second before reporting failure
- **AND** it reports fixed guidance without exposing credentials or child output

### Requirement: Review range ancestry diagnostics

The runner SHALL validate ancestry between the resolved base, candidate and optional prior review commits before preparing a review.

#### Scenario: Resolve an ancestry range in a long worktree path

- **WHEN** the runner checks ancestry between distinct resolved review commits
- **THEN** it passes a trailing `--` to `git rev-list` so Git handles the range only as revisions, even when testing it as a filename would exceed Windows path limits

#### Scenario: The base diverges from the candidate

- **WHEN** the resolved `--base` commit is not an ancestor of the candidate `--head`
- **THEN** the runner identifies the mismatch and suggests passing the worktree's base SHA or rebasing the candidate

#### Scenario: The prior review falls outside the range

- **WHEN** the resolved `--prior-head` is not an ancestor of `--head` or does not descend from `--base`
- **THEN** the runner identifies the failed ancestry relationship and explains how to select a valid range
