## ADDED Requirements

### Requirement: Review CLI help

The repository runner SHALL support `--help` without resolving the checkout or launching a review.

#### Scenario: Show available options

- **WHEN** the operator invokes the runner with `--help`
- **THEN** the runner prints usage and exits successfully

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

### Requirement: Prior approval advisories

The runner SHALL accept an exact-candidate approval with an empty findings array or only valid low-severity findings in text, Claude JSON and prior review formats. It SHALL reject approvals containing medium, high or critical findings.

#### Scenario: Follow up on an approved prior review

- **WHEN** a valid approval includes only low findings
- **THEN** the runner accepts the verdict and retains the findings
- **AND** a matched predecessor's findings appear in the follow-up checklist

#### Scenario: Reject contradictory approval

- **WHEN** an approval includes a finding above low severity
- **THEN** the runner rejects the verdict
