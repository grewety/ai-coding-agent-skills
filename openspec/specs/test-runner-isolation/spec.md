---
metadata_version: 1
artifact: spec
capability: test-runner-isolation
---
# test-runner-isolation Specification

## Purpose

Keep repository test fixtures private and preserve worker and nested CLI coverage while enforcing exact environments for isolation probes.

## Requirements

### Requirement: Private POSIX fixture creation

The runner SHALL deny group and other write access by default before parallel and native fixture setup and during fixture execution. It SHALL preserve every inherited mask restriction and request 0700 for native directories and 0600 for native files. It SHALL preserve explicit unsafe test cases and Windows ACL behavior.

#### Scenario: Permissive and ordinary masks
- **WHEN** parallel and native runs start under POSIX umask 002 or 022
- **THEN** each worker observes 022 and native fixture homes, temporary directories and templates have mode 0700
- **AND** generated native wrappers and Git configuration have mode 0600

#### Scenario: Stricter permissions and deliberate violations
- **WHEN** a worker starts under 077 and a negative fixture explicitly makes an ancestor group writable
- **THEN** the worker retains 077 and the production ownership guard rejects the unsafe ancestor

#### Scenario: System temporary directory under a Git ancestor
- **WHEN** a Linux native or parallel run has a clean eligible scratch root and a Git marker appears above the system temporary directory
- **THEN** wiki dry-run succeeds in clean scratch without publishing output
- **AND** the production guard still rejects explicit output inside a Git repository

### Requirement: Nested CLI coverage and strict environment controls

The runner SHALL preserve NODE_V8_COVERAGE through parallel and native fixture imports, tick cases and ordinary nested CLI launches. It SHALL isolate coverage settings only for explicit environment controls and SHALL preserve exact child environment assertions and the existing supervisor fixture inventory.

#### Scenario: Instrumented CLI launches
- **WHEN** an instrumented worker runs ordinary synchronous and asynchronous Node commands and isolated tick cases
- **THEN** V8 records executed worker and child source code and all 171 supervisor tests remain registered

#### Scenario: Exact environment probes
- **WHEN** a strict child environment probe runs with ambient coverage enabled
- **THEN** its observed child environment omits NODE_V8_COVERAGE entirely and matches the expected environment
- **AND** the calling worker retains its coverage destination

#### Scenario: Normal and instrumented suite parity
- **WHEN** each of `npm test` and `npm test -- --experimental-test-coverage --test-reporter=lcov` runs under each POSIX mask 002 and 022 without external preloads
- **THEN** all four runs succeed and each coverage run produces parseable non-empty LCOV containing executed source lines
- **AND** repeated runs preserve the full set of covered source paths and comparable aggregate V8 line, branch and function coverage against main
