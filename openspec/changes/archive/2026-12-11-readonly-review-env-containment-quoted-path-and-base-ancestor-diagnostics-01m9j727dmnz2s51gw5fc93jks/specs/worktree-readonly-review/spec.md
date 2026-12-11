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
- **AND** on Windows the runner removes matched surrounding double quotes from `PATH` entries before applying the path checks
- **AND** the runner excludes unrelated variables, API keys, and OAuth token overrides

#### Scenario: Validate the injected refresh option

- **WHEN** the runner receives a refresh option
- **THEN** it uses the default refresh for `undefined`, disables refresh for `null` or `false`, and accepts functions as callbacks
- **AND** other values cause a type error that omits the supplied value

#### Scenario: Settle a cancelled refresh

- **WHEN** the caller aborts or the ten-second deadline expires while the refresh child is running
- **THEN** the runner sends `SIGKILL` and waits for child exit or close for at most one more second before reporting failure
- **AND** it reports fixed guidance without exposing credentials or child output

## ADDED Requirements

### Requirement: Review range ancestry diagnostics

The runner SHALL validate ancestry between the resolved base, candidate and optional prior review commits before preparing a review.

#### Scenario: The base diverges from the candidate

- **WHEN** the resolved `--base` commit is not an ancestor of the candidate `--head`
- **THEN** the runner identifies the mismatch and suggests passing the worktree's base SHA or rebasing the candidate

#### Scenario: The prior review falls outside the range

- **WHEN** the resolved `--prior-head` is not an ancestor of `--head` or does not descend from `--base`
- **THEN** the runner identifies the failed ancestry relationship and explains how to select a valid range
