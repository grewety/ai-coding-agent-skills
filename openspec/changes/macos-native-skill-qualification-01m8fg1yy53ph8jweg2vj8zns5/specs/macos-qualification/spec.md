# macOS qualification

## Purpose

Provide evidence-bound qualification of native Apple Silicon skill installation and execution while preserving the host and distinguishing untested routes.

## ADDED Requirements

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
