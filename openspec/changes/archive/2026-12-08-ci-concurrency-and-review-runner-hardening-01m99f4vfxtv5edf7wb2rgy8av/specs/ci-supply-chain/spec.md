## MODIFIED Requirements

### Requirement: Avoid duplicate and superseded verification runs

The `Verify skills` workflow SHALL verify pushes to `main` and unfiltered `pull_request` events. Workflow-level concurrency SHALL group runs by workflow and Git ref and cancel superseded pending or running verification in the same group.

#### Scenario: An open pull request receives a new commit

- **WHEN** a commit is pushed to a topic branch with an open pull request
- **THEN** the push event does not launch a second verification workflow
- **AND** the pull request event launches verification and supersedes any stale run for that same pull request
- **AND** verification for other pull requests and `main` is unaffected

#### Scenario: Main receives consecutive pushes

- **WHEN** multiple pushes reach `main` while a prior verification is pending or running
- **THEN** the newer push launches verification and supersedes the older main run
- **AND** verification for pull requests is unaffected
