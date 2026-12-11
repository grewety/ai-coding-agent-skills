## ADDED Requirements

### Requirement: Default Claude OAuth refresh containment

The runner SHALL verify the canonical host profile, pass only allowed environment variables to the default refresh child, and wait for bounded child settlement on cancellation.

#### Scenario: Check the profile before spawning

- **WHEN** preparing a default refresh for an expired file credential
- **THEN** the runner resolves the profile's real path, using the nearest existing ancestor when trailing components are absent
- **AND** it refuses to spawn if the requested or canonical profile is inside the review checkout or either Git metadata directory
- **AND** it passes the canonical profile as `CLAUDE_CONFIG_DIR`

#### Scenario: Forward the host environment

- **WHEN** starting the default refresh child
- **THEN** the runner forwards only the canonical profile and defined host home, application data, system root, `PATH`, `TEMP`, `TMP`, HTTP and HTTPS proxy and bypass variables in uppercase and lowercase, and `NODE_EXTRA_CA_CERTS`, `SSL_CERT_FILE`, and `SSL_CERT_DIR`
- **AND** forwarded `PATH` entries, temp paths, and TLS CA paths are absolute and remain outside the review checkout and both Git metadata directories after canonical resolution
- **AND** unrelated variables, API keys, and OAuth token overrides are excluded from the child environment

#### Scenario: Settle a cancelled refresh

- **WHEN** the caller aborts or the ten-second deadline expires while the refresh child is running
- **THEN** the runner sends `SIGKILL` and waits for child exit or close for at most one more second before reporting failure
- **AND** it reports fixed guidance without exposing credentials or child output
