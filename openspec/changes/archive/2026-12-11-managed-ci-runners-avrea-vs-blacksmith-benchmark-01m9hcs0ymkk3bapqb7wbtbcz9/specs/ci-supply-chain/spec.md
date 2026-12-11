## ADDED Requirements

### Requirement: Isolate manual CI runner benchmarks

The benchmark workflow SHALL run only on `workflow_dispatch` and preserve
the default verification workflow and required `verify` check. It SHALL
use only read-only contents access, the checkout and Node setup action pins
from verification, disabled checkout credential persistence and package
manager caching, Node 22, and explicit job timeouts. Workflow inputs passed
into shell steps SHALL enter through environment variables. Concurrent
benchmark runs SHALL retain independent slots.

#### Scenario: An operator selects a provider and workload

- **WHEN** an operator dispatches with a supported provider, OS filter, and Windows shard count of one, four, or eight
- **THEN** only the selected operating systems run on the chosen provider's approved labels
- **AND** each selected OS covers the full test inventory through one unsharded invocation or disjoint Windows shards

#### Scenario: A benchmark job collects timing evidence

- **WHEN** a selected job executes the verification workload
- **THEN** the job summary includes its UTC start and the duration and exit status of each attempted install, test, and build phase
- **AND** the test log includes per-file timings
- **AND** a failing phase fails the job while other matrix jobs can complete

#### Scenario: A Windows benchmark runner starts

- **WHEN** a Windows benchmark job prepares fixture tools
- **THEN** the job exposes Git for Windows fixture tools and probes x64 Python 3 in the tool cache before checking PATH and standard locations
- **AND** the job logs Python discovery and ACL setup results and probes the .NET Framework compiler used by the fixtures

#### Scenario: Ordinary repository events occur

- **WHEN** a push or pull request occurs, including a pull request from a fork
- **THEN** the benchmark workflow does not start
- **AND** no benchmark check is required for verification
