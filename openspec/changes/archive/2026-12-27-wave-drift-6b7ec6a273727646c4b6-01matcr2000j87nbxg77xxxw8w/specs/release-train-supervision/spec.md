## MODIFIED Requirements

### Requirement: Live nonblocking Herdr notification

For a successful batch with notification authority, the Supervisor SHALL use fresh `hc ls --json` matches for `skills_herdr_match`, exclude finished panes, prefer live `sup-*` Supervisors over Drivers and never hardcode terminal addresses. It SHALL send at most one concise `hc send` with only the fields in the handoff scenario and resume local work without waiting for acknowledgement, subject to existing local gates. Handoffs and unnotified records MUST exclude machine-local paths and usernames.

#### Scenario: Two new briefs and several roles
- **WHEN** two new briefs pass strict validation and a live matching Supervisor, a live Driver and a finished Supervisor appear
- **THEN** one combined informational handoff goes to the live Supervisor and local work resumes immediately

#### Scenario: Handoff for a validated batch
- **WHEN** the Supervisor sends a handoff for a validated batch
- **THEN** the handoff contains only newly created vault-relative brief paths, the `wiki-check --strict` result, the status `uncommitted, awaiting upstream custody` and the optional identifier allowed for linked vault worktrees

#### Scenario: Rotation or delivery uncertainty
- **WHEN** a validated batch remains unnotified because no unique authorized live target remains or sending fails
- **THEN** the wave record lists the unnotified vault-relative brief paths, the reason and the status `uncommitted, awaiting upstream custody`
- **AND** the Supervisor continues the local Wave-Train without polling, retrying or blocking on the pane

#### Scenario: Intake in a linked vault worktree
- **WHEN** newly created briefs are in a linked vault worktree
- **THEN** the handoff and any unnotified record may include a non-private worktree label or branch name alongside the relative paths
