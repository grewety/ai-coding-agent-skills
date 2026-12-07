---
metadata_version: 1
artifact: spec
capability: pr-watch-snapshot
---
# pr-watch-snapshot Specification

## Purpose

Provide a single-call, strictly read-only exact-head PR, CI, security thread,
and GitHub Actions status snapshot CLI returning one deterministic state for
release-train supervision.

## Requirements

### Requirement: Read-only exact-head observation

The packaged snapshot CLI SHALL validate the repository and PR selector and report compact JSON bound to an open pull request's current head. It SHALL use only read operations and treat external text as bounded inert display data. An invalid selector, unavailable or incomplete evidence, changed head, or unclassified outcome SHALL exit nonzero without a snapshot state.

#### Scenario: An observation loses its head binding

- **WHEN** the PR head changes before the observation is returned
- **THEN** the CLI exits nonzero without a snapshot state

### Requirement: Seven classified snapshot states

The CLI SHALL report a single one of the following states from the observed evidence.

#### Scenario: A PR is clean

- **WHEN** all required checks succeed, all observed optional checks succeed or skip, no unresolved threads remain, and GitHub reports a clean merge state
- **THEN** the snapshot reports `CLEAN`

#### Scenario: Checks are active

- **WHEN** checks or workflow runs are active or queued
- **THEN** the snapshot reports `RUNNING` with OS, elapsed minutes and active step for observable active jobs

#### Scenario: All failed jobs in a run failed to acquire a runner

- **WHEN** failed or cancelled jobs have empty step lists and GitHub runner-acquisition failure annotations and there is no competing failure or active work
- **THEN** the snapshot reports `RUNNER_OUTAGE_RERUNNABLE` with literal `gh run rerun <id> --failed` advice for each affected run

#### Scenario: Actions reports service degradation

- **WHEN** the exact head has zero Actions runs, CI evidence is missing, and GitHub Status reports Actions degradation or outage
- **THEN** the snapshot reports `GITHUB_ACTIONS_OUTAGE`

#### Scenario: A workflow trigger appears missing

- **WHEN** Actions is operational, CI evidence and exact-head workflow runs are absent, and more than 90 seconds have elapsed since the latest available timestamp among PR creation, the current head commit, and a force-push to that head
- **THEN** the snapshot reports `WEBHOOK_MISSING_REOPENABLE`

#### Scenario: An older PR receives a fresh head

- **WHEN** the current head was committed or force-pushed within the last 90 seconds and no workflow runs are visible
- **THEN** the snapshot withholds `WEBHOOK_MISSING_REOPENABLE`

#### Scenario: Review threads require attention

- **WHEN** unresolved security or other review threads exist without higher-priority failed CI steps
- **THEN** the snapshot reports `AIKIDO_THREAD` with available file, line and bounded summary

#### Scenario: A measured CI step fails

- **WHEN** a terminal CI job has failing steps
- **THEN** the snapshot reports `REAL_CI_FAILURE` with the job and failed step names
