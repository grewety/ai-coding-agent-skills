## ADDED Requirements

### Requirement: Check inherited AgY hooks before headless review

Host AgY preparation SHALL enforce the same bounded, shell-free whole-command and whole-script PreToolUse allowlist as delivery-wiki-readiness for .gemini/config/hooks.json under profile.canonical (HOME on POSIX, USERPROFILE on Windows) and any distinct resolved Windows home.canonical. Combine both homes before launch. Apply only hook checks to inherited state and keep session permissions in scratch.

#### Scenario: Refuse unsafe inherited hooks
- **WHEN** either home contains an enabled ask or force_ask, or a hook cannot be verified within the canonical home and 64 KiB limit
- **THEN** reject before agy --print with blocked taking precedence over indeterminate and only sanitized codes, without executing hooks or changing host files

#### Scenario: Clean native profile
- **WHEN** hooks are absent, disabled or proven harmless throughout and the other review safeguards pass
- **THEN** scratch settings retain request-review and allowNonWorkspaceAccess false with exactly `allow: ["read_file(*)"]`, `ask: []` and `deny: ["command(*)", "write_file(*)", "read_url(*)", "mcp(*)"]`
- **AND** preserve native login, --mode plan, --sandbox, --disable-slash-commands, --add-dir for scratch, JSON output and pre- and post-review checkout integrity

## MODIFIED Requirements

### Requirement: Explicit Claude host OAuth
The runner SHALL accept `--host-auth` for Claude and AgY. Claude SHALL use an isolated profile and plan mode, prefer the trimmed environment token, and check file credential expiry before launch. Expired file credentials SHALL require one bounded, non-interactive refresh and a fresh credential. AgY SHALL use its native host profile, sandboxed plan mode and read-only session settings. Both SHALL enforce pre- and post-review checkout integrity checks.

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

#### Scenario: Run a host-authenticated AgY review

- **WHEN** the operator selects `--client agy --host-auth` on a clean checkout
- **THEN** the runner uses the native host profile under process supervision with `--mode plan --sandbox --disable-slash-commands --output-format json` and an ephemeral `--settings` file
- **AND** the read-only settings disable non-workspace access, permit only `read_file(*)` and deny `command(*)`, `write_file(*)`, `read_url(*)`, and `mcp(*)`
- **AND** the runner includes the exact committed base-to-HEAD diff as data in the prompt file
- **AND** the runner requires successful process settlement, a valid exact-HEAD verdict and passing pre- and post-review checkout integrity checks

#### Scenario: Reject a dirty host AgY checkout

- **WHEN** the operator selects `--client agy --host-auth` on a dirty checkout, even with `--allow-dirty`
- **THEN** the runner fails before launching AgY

#### Scenario: Retain scratch after an unsettled AgY launch

- **WHEN** the runner cannot verify that the host-authenticated AgY process tree settled
- **THEN** the runner withholds the verdict and retains the scratch directory and settings
- **AND** scratch is removed after a settled launch, even if the review fails
