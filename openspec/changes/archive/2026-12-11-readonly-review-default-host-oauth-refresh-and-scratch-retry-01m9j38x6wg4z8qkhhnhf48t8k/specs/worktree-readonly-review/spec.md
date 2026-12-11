## MODIFIED Requirements

### Requirement: Explicit Claude host OAuth
The runner SHALL accept `--host-auth` only for Claude. It SHALL prefer the trimmed environment token over host file credentials and validate any file expiry before launching. For expired file credentials it SHALL attempt one bounded, non-interactive refresh and require a fresh credential before review. It SHALL preserve the isolated review profile, plan mode and pre- and post-review checkout integrity checks.

#### Scenario: Run Claude OAuth on Windows

- **WHEN** the operator opts in on Windows and provides usable Claude OAuth credentials
- **THEN** Claude runs directly under native process supervision without a Codex elevated-sandbox probe
- **AND** the client uses plan mode with only read-only inspection tools and receives the committed diff on stdin as review data
- **AND** an unsettled launch, changed worktree or invalid verdict fails the review

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in on Linux and provides usable Claude OAuth credentials
- **THEN** the sandboxed client uses plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

#### Scenario: Use existing host credentials

- **WHEN** the operator opts in without an explicit token
- **THEN** the runner reads the regular credentials file from the selected Claude configuration directory or default host profile
- **AND** it uses the trimmed `claudeAiOauth.accessToken` if `claudeAiOauth.expiresAt` is absent or is a finite epoch-millisecond number strictly later than the current time
- **AND** missing, malformed, or linked credentials fail before the review launches

#### Scenario: Refresh expired file credentials

- **WHEN** the operator opts in without an explicit token and the file token has a valid expiry at or before the current time
- **THEN** the runner attempts one non-interactive Claude refresh with tools and MCP disabled and a ten-second deadline
- **AND** the runner resolves Claude outside the review checkout and its Git metadata and discards all refresh process output
- **AND** the runner proceeds only if the reread credential contains a usable token with a finite future expiry

#### Scenario: Refuse unusable host credentials

- **WHEN** the file token is whitespace-only, its expiry is invalid, or the refresh attempt fails or leaves no usable unexpired credential
- **THEN** the runner stops before launching the review without exposing credential contents
- **AND** a failed refresh reports the platform-specific restricted Claude command or `claude auth login`

#### Scenario: Retry Windows review scratch cleanup

- **WHEN** the Windows reviewer has settled and transient open handles prevent scratch removal
- **THEN** the runner retries recursive removal with six retries and a 50 ms base delay.
