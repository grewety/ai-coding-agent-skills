---
metadata_version: 1
artifact: spec
capability: macos-qualification
---
# macOS qualification

## Purpose

Provide evidence-bound qualification of native Apple Silicon skill installation and execution while preserving the host and distinguishing untested routes.

## Requirements

### Requirement: Isolated native qualification
Qualification SHALL use the pinned release on native Apple Silicon macOS in disposable isolated homes and retain the commands, environment, results and package integrity evidence without modifying existing profiles or workspaces.

#### Scenario: Installed packages are inspected
- **WHEN** prerequisites are available and the local installer runs in an isolated home
- **THEN** the report identifies installed packages, compares complete package bytes and records discovery independently from execution.

#### Scenario: Native offline checks run
- **WHEN** the prerequisites for a native offline check are available
- **THEN** the report retains its command, exit status and output for the full test and build, Git/worktree and Direct-CLI fixtures, proposal validation, workspace setup, read-only status and process-creation denial probes.

### Requirement: Fail-closed qualification results
Qualification SHALL identify each route as passed, failed, blocked or not run, with evidence and missing prerequisites, and SHALL NOT claim support for an unverified route.

#### Scenario: A prerequisite is missing
- **WHEN** a required tool or host capability is absent
- **THEN** dependent checks are reported blocked or not run and no successful execution is inferred.

#### Scenario: Live review is not authorized
- **WHEN** clean-host reviewer credentials or a separate live inference grant are absent
- **THEN** the live smoke remains blocked or not run and no personal authentication profile is copied.

### Requirement: Preserve host custody
Qualification SHALL preserve existing host profiles and workspaces, isolate temporary state, retain private raw evidence outside tracked files, and quarantine disposable directories without recursive deletion.

#### Scenario: Verification ends
- **WHEN** the authorized run stops or completes
- **THEN** retained evidence identifies the scratch disposition and the observed host state, without recording host identities or absolute private paths in tracked artifacts.

### Requirement: Full-suite native portability evidence

Qualification SHALL run the full default test suite on Linux and on native Apple Silicon macOS, with macOS runs covering both aliased and canonical temporary roots. The acceptance runs SHALL exit zero with no failures. Intentional platform skips SHALL report the unsupported prerequisite and preserve portable coverage.

#### Scenario: An aliased temporary root is supplied on macOS
- **WHEN** the default suite receives a disposable `TMPDIR` through the `/tmp` alias and a symlink to its canonical directory
- **THEN** fixture setup succeeds with canonical paths while intentional alias and symlink rejection checks remain active
- **AND** the full-suite report records the executed revision, root and resolved path, and pass, failure and skip counts with zero failures.

#### Scenario: A canonical temporary root is supplied on macOS
- **WHEN** the default suite is rerun on the same revision with a verified canonical `TMPDIR` under `/private/tmp`
- **THEN** it exits zero with zero failures and any Linux-only skips show their reason.

#### Scenario: Build and installation follow the native test runs
- **WHEN** the build and local installer run from the verified revision in the disposable native workspace
- **THEN** both exit zero, and the installer exercises only fake homes
- **AND** retained command logs and a verified checksum manifest cover both test runs, build and installation, with matching observed top-level home metadata and a recorded quarantine disposition.

#### Scenario: Linux verification and published observations
- **WHEN** the change is readied for finish
- **THEN** the Linux full suite exits zero without suppressing Linux containment tests
- **AND** the current qualification spec and relevant documentation report the measured revision, counts and exclusions without inferring live reviewer qualification.

## Qualification observation

For release `4214628870d08fcb91f390d82e6ec9dd3a1a6a8a`, one arm64 macOS 26.7.3 runner used a SHA-256 verified Node 22.22.1 distribution, npm 10.9.4 and OpenSpec 2.1.1 in an isolated temporary home. The host's Git was 2.50.1. Results describe this runner and release only.

| Check | Result | Observation |
| --- | --- | --- |
| Native local install | Pass | Seven packages in each of two isolated client directories matched the canonical package bytes. Runtime loading was not tested. |
| Strict OpenSpec and metadata validation | Pass | Both commands exited zero on the pinned release checkout. |
| Native distribution build | Pass | The build produced seven skills and three plugins in disposable output. |
| Git environment and workspace fixtures | Pass | Git environment: 14 passed and one skipped; workspace: 11 passed. A separate disposable worktree setup and read-only Git/workspace status probe passed. |
| Full native test suite | Fail | A canonical temporary-path rerun reported 588 passed, 102 failed and 13 skipped. The earlier noncanonical-path run also failed. Bounded-worker tests include a Linux-only supervisor; other failures require their own investigation. |
| Direct-CLI fixture | Fail | The focused native suite reported 21 passed and 38 failed. |
| macOS process-creation denial | Pass | The native host probe reported `macos-nproc-zero`; this does not establish a successful reviewer turn. |
| Live reviewer smoke | Blocked | The operator reported Claude Code 2.1.332 unauthenticated. No credentials were copied and no live inference was run. |

The disposable root was quarantined. Before/after home snapshots matched for top-level metadata and three file hashes; this is not a recursive verification of all home bytes. Raw command output and statuses remain in private operator records.

## Test-suite portability observation

Witness `d6a980f1b08f2cae656cf4d378ef4294161fe962` ran on macOS 26.7.3 on `arm64` with Node 22.22.1, OpenSpec 2.1.1 and the installed Apple Command Line Tools Python.

| `TMPDIR` | Tests | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: | ---: |
| Aliased `/tmp` | 705 | 667 | 0 | 38 |
| Canonical `/private/tmp` | 705 | 667 | 0 | 38 |

The build produced nine skill packages and four Claude plugins. The disposable Claude Code and Codex installation passed. The run verified the retained log checksums, compared matching top-level home metadata and quarantined the scratch directory. This observation covers the synthetic fixtures and isolated installation on the measured runner. Live reviewer qualification has its own evidence requirement.
