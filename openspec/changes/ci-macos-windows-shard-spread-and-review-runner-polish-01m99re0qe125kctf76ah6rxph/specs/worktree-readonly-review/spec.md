## MODIFIED Requirements

### Requirement: Strict exact-candidate verdict

The repository runner SHALL require a read-only launch and a structured verdict naming the exact candidate with an approve or changes-requested disposition, findings and coverage limitations. It SHALL apply the same strict JSON and schema checks to a standalone verdict and to the verdict extracted from a single JSON fence.

#### Scenario: Return a valid verdict

- **WHEN** the read-only reviewer settles successfully with a valid verdict for the candidate and the workspace identity remains unchanged
- **THEN** the runner emits the validated verdict

#### Scenario: Return a single fenced verdict surrounded by prose

- **WHEN** direct verdict text or a supported Claude or prior-review envelope's result contains one JSON fence with an exact-candidate verdict and surrounding prose
- **THEN** the runner extracts and validates the fenced verdict

#### Scenario: Refuse unsafe or invalid review evidence

- **WHEN** the worktree is dirty without an explicit override, the worktree identity changes, the transport fails or the result is malformed, ambiguous or names a different commit
- **THEN** the runner exits unsuccessfully and withholds the verdict

### Requirement: Explicit Claude host OAuth

The runner SHALL accept `--host-auth` only for Claude and prefer the environment token over host file credentials. It SHALL trim and validate the selected token and check the file's optional expiry before launch. It SHALL use plan mode for host OAuth and preserve file-write denial, pre- and post-review integrity checks, and the default isolated authentication path.

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in and provides a Claude OAuth token
- **THEN** the sandboxed Claude client uses that token in plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

#### Scenario: Use existing host credentials

- **WHEN** the operator opts in without an explicit token
- **THEN** the runner reads the regular credentials file from the selected Claude configuration directory or default host profile
- **AND** it uses the trimmed `claudeAiOauth.accessToken` if `claudeAiOauth.expiresAt` is absent or is a finite epoch-millisecond number strictly later than the current time
- **AND** missing, malformed, or linked credentials fail before the review launches

#### Scenario: Refuse unusable host credentials

- **WHEN** the file token is whitespace-only or the expiry is invalid or at or before the current time
- **THEN** the runner rejects the credentials before launching and reports the cause without exposing credential contents
