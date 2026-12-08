## MODIFIED Requirements

### Requirement: Worktree-scoped checkout integrity

The repository runner SHALL verify the reviewed worktree HEAD, checked-out branch ref, status and content before and after review. The selected base commit SHALL remain unchanged and an ancestor of the candidate.

#### Scenario: A sibling worktree commits

- **WHEN** a sibling branch outside the review range advances during review
- **THEN** an otherwise unchanged candidate remains eligible for a verdict

#### Scenario: The review checkout or base changes

- **WHEN** the checkout HEAD, branch identity or worktree state changes, or the pinned base commit is unavailable or ceases to be an ancestor
- **THEN** the runner fails the review and withholds the verdict

#### Scenario: The base ref advances

- **WHEN** the ref supplied to `--base` moves after the runner resolves it at startup
- **THEN** the runner uses the original commit ID for the diff, review metadata and ancestry checks
- **AND** an otherwise unchanged candidate remains eligible for a verdict
