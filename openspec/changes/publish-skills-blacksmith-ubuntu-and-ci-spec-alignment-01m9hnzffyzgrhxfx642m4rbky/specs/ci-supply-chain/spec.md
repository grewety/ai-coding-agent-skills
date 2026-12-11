## MODIFIED Requirements

### Requirement: Admit only main branch Pages builds

Pages SHALL build and deploy only for the exact `refs/heads/main` ref. Manual dispatches SHALL verify the ref on GitHub-hosted Ubuntu before allocating a build runner. Builds SHALL use Blacksmith Ubuntu only in the canonical repository and fall back to `ubuntu-latest` elsewhere. Builds SHALL check out the event commit and reject linked or special archive entries. Deployment SHALL run on `ubuntu-latest` and use the artifact name from the successful build in the same workflow run.

#### Scenario: An operator dispatches Pages from another ref

- **WHEN** a Pages dispatch targets a topic branch, a tag or a ref whose case differs from main
- **THEN** the GitHub-hosted ref check prevents build runner allocation and the workflow cannot deploy a Pages artifact

#### Scenario: An eligible main push or dispatch selects a build runner

- **WHEN** a Pages push or manual dispatch targets the exact `refs/heads/main` ref
- **THEN** the build uses `blacksmith-4vcpu-ubuntu-2404` in `grewety/ai-coding-agent-skills` and `ubuntu-latest` in other repositories

#### Scenario: Pages rejects unsafe archive entries

- **WHEN** a main build encounters symbolic links, hard links or special files in the site archive
- **THEN** the build fails and deployment is skipped

#### Scenario: Pages deploys the successful build

- **WHEN** the build succeeds in an uncancelled Pages run triggered by a main push or eligible dispatch
- **THEN** deployment runs on `ubuntu-latest` and selects the immutable artifact by the build's attempt-specific name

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
- **AND** the dispatch uses the GitHub-hosted provider or targets the exact `refs/heads/main` ref in `grewety/ai-coding-agent-skills` for Avrea or Blacksmith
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
