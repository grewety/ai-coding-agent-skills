# Native test scheduling

## Purpose

Define how the test runner schedules isolated native fixtures across processes
on macOS and Windows for every supported runner class, so verification wall time
reflects real work instead of an artificial concurrency ceiling, while
isolation, the complete inventory and the serial path stay intact.

## ADDED Requirements

### Requirement: Bounded native fixture oversubscription

The test runner SHALL schedule sharded native fixture runs with a bounded
oversubscription of the available parallelism instead of clamping concurrency to
the CPU count. The bound SHALL be the smallest of four times the available
parallelism, twenty concurrent processes, and the host memory divided by 512 MiB
per process, and SHALL never be less than one process. The bound SHALL NOT depend
on the runner provider.

#### Scenario: Sharded native run on a four-core host

- **WHEN** a sharded native run starts on a host reporting four available CPUs and at least 8 GiB of memory
- **THEN** the runner schedules at most sixteen concurrent fixture processes
- **AND** every fixture keeps its private home, temporary and Git configuration paths

#### Scenario: Sharded native run on an eight-core host

- **WHEN** a sharded native run starts on a host reporting eight available CPUs and at least 16 GiB of memory
- **THEN** the runner schedules at most twenty concurrent fixture processes

#### Scenario: Memory-bounded host

- **WHEN** host memory divided by 512 MiB is smaller than four times the available parallelism
- **THEN** the runner uses the memory-derived bound
- **AND** the bound is never less than one process

#### Scenario: Single-core host

- **WHEN** a sharded native run starts on a host reporting one available CPU
- **THEN** the runner schedules at most four concurrent fixture processes

### Requirement: Unchanged serial and unsharded paths

The runner SHALL keep `--serial` at exactly one fixture process and SHALL keep
unsharded native runs at the smaller of four processes and the available
parallelism. Shard counts, job ordering and fixture isolation SHALL remain
unchanged by the concurrency bound.

#### Scenario: Serial inventory

- **WHEN** the selected inventory runs with `--serial`
- **THEN** the runner uses exactly one fixture process
- **AND** an environment concurrency override does not change that

#### Scenario: Unsharded native run

- **WHEN** an unsharded native run starts on a host reporting eight available CPUs
- **THEN** the runner schedules at most four concurrent fixture processes

### Requirement: Bounded concurrency override

The runner SHALL accept an integer environment override for native fixture
concurrency, SHALL bound it to 1 through 32 processes, SHALL ignore malformed or
non-positive values, and SHALL NOT let it override the serial path.

#### Scenario: Valid override

- **WHEN** a sharded native run starts with an override of 6
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Malformed or excessive override

- **WHEN** a sharded native run starts with a non-numeric, zero, negative or larger-than-32 override
- **THEN** the runner ignores it or clamps it to 32 processes
- **AND** the computed bound applies when the value is ignored

### Requirement: Per-runner-class performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and
Windows verification jobs for each measured runner class, together with the
five slowest suites, before crediting any performance target for native
scheduling. Material slowdown, new timeouts, out-of-memory failures or new
fixture flakes SHALL be treated as abort conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Candidate regresses

- **WHEN** the candidate shows material slowdown, a new timeout, an out-of-memory failure or a new fixture flake on any measured runner class
- **THEN** the candidate is reverted or the override is lowered instead of being credited
