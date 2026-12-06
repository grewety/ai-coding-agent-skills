---
metadata_version: 1
artifact: spec
capability: native-test-scheduling
---
# native-test-scheduling Specification

## Purpose

Define how the test runner schedules isolated native fixtures across processes on
macOS and Windows, keep the default bound safe for deadline-sensitive fixtures,
and require same-runner evidence before any higher concurrency is credited.

## Requirements

### Requirement: Bounded native fixture concurrency

Without a valid concurrency override, the test runner SHALL schedule sharded
native fixture runs with at most the smaller of the platform process limit —
four processes on macOS and other platforms, eight on Windows — and the
available parallelism, and SHALL never schedule fewer than one process.

#### Scenario: Sharded macOS run

- **WHEN** a sharded native run starts on macOS reporting three available CPUs without a concurrency override
- **THEN** the runner schedules at most three concurrent fixture processes
- **AND** every fixture keeps its private home, temporary and Git configuration paths

#### Scenario: Sharded macOS run on a larger host

- **WHEN** a sharded native run starts on macOS reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most four concurrent fixture processes

#### Scenario: Sharded Windows run

- **WHEN** a sharded native run starts on Windows reporting eight available CPUs without a concurrency override
- **THEN** the runner schedules at most eight concurrent fixture processes

#### Scenario: Single available CPU

- **WHEN** a sharded native run starts on a host reporting one available CPU
- **THEN** the runner schedules exactly one fixture process

### Requirement: Unchanged serial and unsharded paths

The runner SHALL keep `--serial` at one fixture process and unsharded native
runs at the smaller of four processes and available parallelism, ignoring any
environment concurrency override. Configured shard counts, duration estimates,
job ordering and fixture isolation SHALL NOT depend on the concurrency override,
except that effective per-file shards are bounded by effective concurrency.

#### Scenario: Serial inventory

- **WHEN** the selected inventory runs with `--serial`
- **THEN** the runner uses exactly one fixture process
- **AND** an environment concurrency override does not change that

#### Scenario: Unsharded native run

- **WHEN** an unsharded native run starts on a host reporting eight available CPUs
- **THEN** the runner schedules at most four concurrent fixture processes
- **AND** an environment concurrency override does not change that

### Requirement: Bounded concurrency override

The runner SHALL accept an integer environment override for sharded native
fixture concurrency, SHALL bound it to 1 through 32 processes, SHALL ignore
malformed or non-positive values, and SHALL NOT let it override serial or
unsharded paths.

#### Scenario: Valid override

- **WHEN** a sharded native run starts with an override of 6
- **THEN** the runner schedules at most six concurrent fixture processes

#### Scenario: Malformed or non-positive override

- **WHEN** a sharded native run starts with a non-numeric, zero, negative or fractional override
- **THEN** the runner ignores the override
- **AND** the computed bound applies

#### Scenario: Excessive override

- **WHEN** a sharded native run starts with an integer override larger than 32
- **THEN** the runner clamps the override to 32 processes

### Requirement: Same-runner performance evidence

The project SHALL retain baseline and candidate wall timings for the macOS and
Windows verification jobs for each measured runner class, together with the
five slowest suites, before crediting any performance target for native
scheduling. Material slowdown, new timeouts, out-of-memory failures or new
fixture flakes SHALL be treated as abort conditions for the candidate.

#### Scenario: Candidate is credited

- **WHEN** a candidate changes the native concurrency bound
- **THEN** baseline and candidate wall timings for each measured runner class are retained with the five slowest suites
- **AND** the candidate is credited only when the inventory, isolation and gates are unchanged

#### Scenario: Oversubscribed candidate is refused

- **WHEN** a candidate raises the default native concurrency and the same-runner measurement shows new fixture timeouts or no material wall-time reduction
- **THEN** the candidate is not credited and the default bound is retained or the override is lowered
