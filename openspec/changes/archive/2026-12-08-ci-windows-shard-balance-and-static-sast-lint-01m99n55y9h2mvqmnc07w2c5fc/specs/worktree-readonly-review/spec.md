## MODIFIED Requirements

### Requirement: Explicit Claude host OAuth

The repository runner SHALL accept `--host-auth` only for Claude. A live host-auth launch SHALL prefer the explicit environment token and otherwise read a nonempty `claudeAiOauth.accessToken` from the host Claude credentials file. It SHALL launch in plan mode, keep file-write denial and pre- and post-review integrity checks, and keep the default isolated authentication path supported.

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in and provides a Claude OAuth token
- **THEN** the sandboxed Claude client uses that token in plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

#### Scenario: Use existing host credentials

- **WHEN** the operator opts in without an explicit token
- **THEN** the runner reads the regular credentials file from the selected Claude configuration directory or default host profile
- **AND** missing, malformed, or linked credentials fail before the review launches
