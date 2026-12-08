## MODIFIED Requirements

### Requirement: Explicit Claude host OAuth
The runner SHALL accept `--host-auth` only for Claude. It SHALL prefer the trimmed environment token over host file credentials and validate any file expiry before launching. It SHALL preserve the isolated profile, plan mode and pre- and post-review checkout integrity checks.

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

#### Scenario: Refuse unusable host credentials

- **WHEN** the file token is whitespace-only or the expiry is invalid or at or before the current time
- **THEN** the runner rejects the credentials before launching and reports the cause without exposing credential contents
- **AND** an expired credential reports `claude -p "ok" --max-turns 1` as a refresh step

### Requirement: Windows native Python supervisor path
The repository runner SHALL use the native extended-length namespace for Windows Python supervisor script paths of 240 characters or longer.
The shared supervisor SHALL keep working directories below 259 characters plain and use the extended-length namespace for longer drive and UNC paths. Reviewer executables follow the shared supervisor's executable rules. The supervisor SHALL forward cancellation and require native settlement.
#### Scenario: Long script path
- WHEN the repository runner invokes its Windows Python supervisor with a long script path
- THEN use the namespaced path, preserving an existing namespace and valid UNC form
#### Scenario: Resolve a Windows working directory
- WHEN a Windows review uses a working directory
- THEN keep it plain below 259 characters and use the extended-length form at or above 259 characters
#### Scenario: Cancel a live Windows review
- WHEN a live Claude, Codex or AgY review uses a long path and receives cancellation
- THEN the native supervisor cancels and settles the process tree at standard or extended deadlines
