## ADDED Requirements

### Requirement: Avoid duplicate and superseded verification runs

The `Verify skills` workflow SHALL verify pushes to `main` and unfiltered `pull_request` events. Workflow-level concurrency SHALL cancel superseded runs for the same pull request and preserve separate groups for pushes to `main`.

#### Scenario: An open pull request receives a new commit

- **WHEN** a commit is pushed to a topic branch with an open pull request
- **THEN** the push event does not launch a second verification workflow
- **AND** the pull request event launches verification and supersedes any stale run for that same pull request
- **AND** verification for other pull requests is unaffected

#### Scenario: Main receives consecutive pushes

- **WHEN** multiple pushes reach `main` while a prior verification is pending or running
- **THEN** each push starts its own verification run without cancelling another main verification run

### Requirement: Preserve the required aggregate verification check

The verification workflow SHALL preserve the `verify` job ID and check name. The aggregate job SHALL evaluate the three-runner matrix result and succeed only when the matrix succeeds.

#### Scenario: Verification evaluates all runner results

- **WHEN** a verification workflow runs
- **THEN** the Ubuntu runner runs the full test suite and the macOS and Windows runners run the portable suite
- **AND** all three runners install dependencies and build with Node 22 under read-only contents permissions
- **AND** the aggregate check evaluates the matrix result even if the matrix fails or is skipped

### Requirement: Resolve trusted Hermes scanner imports from the selected checkout

The release scan SHALL resolve the scanner and its sibling `tools.*` imports from the trusted checkout selected by `HERMES_SOURCE` or `--hermes-source`. Import resolution SHALL exclude ambient and previously cached `tools` modules from other locations. Scanner loading and scan validation SHALL remain fail-closed.

#### Scenario: The scanner imports a sibling package module

- **WHEN** a scanner in the selected checkout imports `tools.skills_guard_credentials` and `PYTHONPATH` is unset or empty
- **THEN** the local CLI resolves the sibling from that checkout and returns the ordinary successful scan report for a safe fixture

#### Scenario: Another tools package is available

- **WHEN** a caller with a conflicting ambient or cached `tools` module loads scanners from two trusted checkouts in succession
- **THEN** each scanner uses its selected checkout's helper
- **AND** the caller's prior import state is restored after the operation

#### Scenario: The scanner or inventory is invalid

- **WHEN** the selected scanner or a required selected dependency is missing or fails to load, or the endpoint fails package validation or the community scan
- **THEN** the command reports failure and exits nonzero
