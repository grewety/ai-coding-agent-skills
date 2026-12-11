## ADDED Requirements

### Requirement: Admit only main branch Pages builds

The Pages publishing workflow SHALL build and deploy only for `refs/heads/main`, including manual dispatches. The build SHALL check out the event commit and reject linked or special archive entries. The deploy job SHALL use the artifact name produced by its successful build within the same workflow run.

#### Scenario: An operator dispatches Pages from another ref

- **WHEN** a Pages dispatch targets a topic branch, a tag or a ref whose case differs from main
- **THEN** it cannot build or deploy a Pages artifact

#### Scenario: Pages deploys the successful build

- **WHEN** a main build packages the checked site
- **THEN** it rejects symbolic links, hard links and special files
- **AND** deployment selects the immutable artifact by the build's attempt-specific name

### Requirement: Verify release source and artifact identity

The release verification job SHALL require protected numeric version tags and verify that the checked-out event commit is reachable from `origin/main` before running repository commands that build or install packages. Each publisher SHALL use the immutable artifact ID emitted by successful verification, fail on digest mismatches, and confirm the current remote tag resolves to the same commit before publishing. The npm publishers SHALL publish the verified tarball with lifecycle scripts disabled.

#### Scenario: A tag points to unintegrated content

- **WHEN** the version tag lacks repository protection or the event commit differs from the checkout or is unreachable from main
- **THEN** release verification fails before dependency installation and blocks publication

#### Scenario: The verified build supplies release artifacts

- **WHEN** a publication job starts from a successful verification
- **THEN** it selects the exact artifact ID from verification and fails on a transport or payload digest mismatch
- **AND** a missing or moved remote tag blocks publication

### Requirement: Restrict managed benchmark dispatches

Manual benchmark dispatches SHALL allow Avrea and Blacksmith only for `refs/heads/main` in `grewety/ai-coding-agent-skills`. The GitHub-hosted provider SHALL remain available for other dispatch refs.

#### Scenario: A managed benchmark is requested on another ref

- **WHEN** an operator requests Avrea or Blacksmith from a topic branch, tag or another repository
- **THEN** the hosted planner fails before producing a managed runner matrix
