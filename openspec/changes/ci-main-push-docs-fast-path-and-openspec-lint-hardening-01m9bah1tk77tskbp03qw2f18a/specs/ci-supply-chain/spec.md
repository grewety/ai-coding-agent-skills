## MODIFIED Requirements

### Requirement: Avoid duplicate and superseded verification runs

The `Verify skills` workflow SHALL verify pushes to `main` and unfiltered `pull_request` events. Workflow-level concurrency SHALL group pull-request runs by workflow and Git ref and cancel superseded pending or running verification in the same group. It SHALL group main-push runs by workflow, Git ref and head SHA and leave in-progress main-push runs active.

#### Scenario: An open pull request receives a new commit

- **WHEN** a commit is pushed to a topic branch with an open pull request
- **THEN** the push event does not launch a second verification workflow
- **AND** the pull request event launches verification and supersedes any stale run for that same pull request
- **AND** verification for other pull requests and `main` is unaffected

#### Scenario: Main receives consecutive pushes

- **WHEN** a push reaches `main` at a distinct head SHA while a prior main-push run is pending or running
- **THEN** the newer run enters its own concurrency group and the prior run keeps its slot
- **AND** verification for pull requests is unaffected

### Requirement: Route eligible pull requests to focused verification

For pull requests, the workflow SHALL select fast verification only for a successfully classified, nonempty pull-request diff confined to `README.md`, `AGENTS.md`, `.github/AGENTS.md`, `openspec/` descendants or `docs/` descendants, matched case-sensitively. It SHALL classify the complete NUL-delimited diff from the verified event commits' merge base to their head.

Main pushes SHALL select native verification unless verified as eligible for focused verification under the same allowlist.

#### Scenario: An archive-only pull request qualifies

- **WHEN** a pull request moves OpenSpec records, including a nested `.openspec.yaml`, within `openspec/` and changes only allowlisted paths
- **THEN** the classifier outputs `true` and only the Ubuntu fast verification job runs

#### Scenario: A path leaves the allowlist

- **WHEN** the PR adds, modifies or deletes any disallowed path, or moves a file between an allowlisted and a disallowed path in either direction
- **THEN** the classifier outputs `false` and the full native matrix runs

#### Scenario: A comparison cannot establish eligibility

- **WHEN** the PR diff is empty, the classifier cannot verify the event commits or checkout, or it receives malformed paths or incomplete diff output
- **THEN** a recoverable error produces `false` and selects native verification
- **AND** an unsuccessful classifier job or missing output cannot make the aggregate check succeed

#### Scenario: A superseded pull-request run is cancelled during classification

- **WHEN** a pull-request run is cancelled before verification starts and its classifier is cancelled
- **THEN** the cancelled run starts neither fast nor native verification

#### Scenario: A path contains special characters

- **WHEN** a changed Git path includes a newline, whitespace or non-ASCII bytes
- **THEN** classification treats it as one path and checks its exact location

#### Scenario: A main push changes documentation only

- **WHEN** a non-force push to `refs/heads/main` has valid nonzero 40-character hexadecimal previous and head SHAs
- **AND** the checkout matches the event head and Git verifies that the previous SHA is its ancestor
- **AND** the complete NUL-delimited `before..sha` diff is nonempty and confined to the same case-sensitive allowlist
- **THEN** the classifier outputs `true` and only the Ubuntu fast verification job runs

#### Scenario: A main push cannot qualify for fast verification

- **WHEN** a push fails any eligibility check, checkout or Git fails, or diff output is malformed or incomplete
- **THEN** the classifier outputs `false` and the full eleven-job native matrix runs

#### Scenario: Fast verification executes the local checks

- **WHEN** an eligible pull request or main push reaches fast verification
- **THEN** Ubuntu installs locked repository dependencies, runs OpenSpec 2.3.0 strict validation for all changes and specs, checks repository metadata with issue links required, runs the offline OpenSpec metadata, OpenSpec references, documentation, CI supply-chain, skills, Claude packaging, OpenSpec Delivery, change guard, OpenSpec orchestration core, low-touch review, native installation and terminal adapter suites, and builds the distribution
