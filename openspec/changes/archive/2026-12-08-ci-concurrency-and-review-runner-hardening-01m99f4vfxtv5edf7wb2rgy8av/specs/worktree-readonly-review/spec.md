## ADDED Requirements

### Requirement: Worktree-scoped checkout integrity

The repository runner SHALL verify the reviewed worktree HEAD, checked-out branch ref, status and content before and after review. The selected base commit SHALL remain unchanged and an ancestor of the candidate.

#### Scenario: A sibling worktree commits

- **WHEN** a sibling branch outside the review range advances during review
- **THEN** an otherwise unchanged candidate remains eligible for a verdict

#### Scenario: The review checkout or base changes

- **WHEN** the current branch identity, worktree state, or selected base changes
- **THEN** the runner fails the review and withholds the verdict

### Requirement: Explicit Claude host OAuth

The repository runner SHALL accept `--host-auth` only for Claude. A live host-auth launch SHALL require the operator-provided Claude OAuth token, launch in plan mode, and keep file-write denial and pre- and post-review integrity checks. The default isolated authentication path SHALL remain supported.

#### Scenario: Run a sandboxed Claude OAuth review

- **WHEN** the operator opts in and provides a Claude OAuth token
- **THEN** the sandboxed Claude client uses that token in plan mode with editing tools disabled
- **AND** the sandbox probe and recorded review evidence contain no OAuth token

### Requirement: Prior approval advisories

The repository runner SHALL accept non-blocking low findings on an approved prior verdict and reject findings of any severity on a fresh approval.

#### Scenario: Follow up on an approved prior review

- **WHEN** a prior direct or Claude-enveloped approval at the matched predecessor includes a valid low finding
- **THEN** the follow-up prompt carries the finding into its checklist
