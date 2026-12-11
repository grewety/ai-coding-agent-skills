## ADDED Requirements

### Requirement: Restrict managed native runners to verified owner events

The workflow SHALL emit `use_blacksmith=true` only for verified comparisons
in `grewety/ai-coding-agent-skills` on a push to `refs/heads/main` or
a pull request whose head repository exactly matches the workflow repository.
Event fields used by the classifier SHALL enter through environment variables.
The classifier SHALL emit one fixed native matrix as JSON for the downstream
job and preserve the focused verification path.

#### Scenario: An owner event selects native verification

- **WHEN** a verified main push or same-repository pull request in the canonical repository takes the native route
- **THEN** the classifier outputs `use_blacksmith=true` and the fixed nine-job Blacksmith matrix

#### Scenario: Trust cannot be established

- **WHEN** a fork pull request, a run outside the canonical repository, missing trust metadata, or a recoverable comparison error takes the native route
- **THEN** the classifier outputs `use_blacksmith=false` and the fixed ten-job GitHub-hosted matrix
- **AND** native verification requests no Blacksmith runner

## MODIFIED Requirements

### Requirement: Route eligible pull requests and main pushes to focused verification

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
- **THEN** the classifier outputs `false` and the selected full native matrix runs

#### Scenario: Fast verification executes the local checks

- **WHEN** an eligible pull request or main push reaches fast verification
- **THEN** Ubuntu installs locked repository dependencies, runs OpenSpec 2.3.0 strict validation for all changes and specs, checks repository metadata with issue links required, runs the offline OpenSpec metadata, OpenSpec references, documentation, CI supply-chain, skills, Claude packaging, OpenSpec Delivery, change guard, OpenSpec orchestration core, low-touch review, native installation and terminal adapter suites, and builds the distribution

### Requirement: Isolate manual CI runner benchmarks

The benchmark workflow SHALL run only on `workflow_dispatch` and preserve
the default verification workflow and required `verify` check. It SHALL
use only read-only contents access, the checkout and Node setup action pins
from verification, disabled checkout credential persistence and package
manager caching, Node 22, and explicit job timeouts. Workflow inputs passed
into shell steps SHALL enter through environment variables. Concurrent
benchmark runs SHALL retain independent slots.

#### Scenario: An operator selects a provider and workload

- **WHEN** an operator dispatches with a supported provider, OS filter, a macOS shard count of one or two, and a Windows shard count of one, four, or eight
- **THEN** only the selected operating systems run on the chosen provider's approved labels
- **AND** each selected OS covers the full test inventory through one unsharded invocation or disjoint macOS or Windows shards

#### Scenario: A benchmark job collects timing evidence

- **WHEN** a selected job executes the verification workload
- **THEN** the job summary includes its UTC start and the duration and exit status of each attempted install, test, and build phase
- **AND** the test log includes per-file timings
- **AND** a failing phase fails the job while other matrix jobs can complete

#### Scenario: A Windows benchmark runner starts

- **WHEN** a Windows benchmark job prepares fixture tools
- **THEN** the job exposes Git for Windows fixture tools and probes x64 Python 3 in the tool cache before checking PATH and standard locations
- **AND** the job logs Python discovery and ACL setup results and probes the .NET Framework compiler used by the fixtures
- **AND** the timed workload runs in PowerShell and propagates the first failing phase's exit status

#### Scenario: Ordinary repository events occur

- **WHEN** a push or pull request occurs, including a pull request from a fork
- **THEN** the benchmark workflow does not start
- **AND** no benchmark check is required for verification
