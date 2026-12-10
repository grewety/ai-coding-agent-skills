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

The CLI SHALL validate the repository and PR selector, use only read operations, treat external text as bounded inert display data, and emit compact JSON bound to an open PR's exact head. It SHALL accept optional `--json` with identical output. It SHALL retry a head or merge-state change or inconclusive classification after a brief delay at most once within its deadline. Other errors and a retry without a stable classified result SHALL exit nonzero without a snapshot.

#### Scenario: An observation loses its head binding

- **WHEN** the PR head or merge state changes before the observation is returned
- **THEN** the CLI starts one fresh observation after a brief delay
- **AND** it reports a snapshot only if the new observation classifies and verifies the exact head and merge state

#### Scenario: Classification is temporarily inconclusive

- **WHEN** the available evidence supports no snapshot state
- **THEN** the CLI retries the complete observation once
- **AND** persistent ambiguity exits nonzero without a snapshot state

#### Scenario: A non-transient failure occurs

- **WHEN** the selector is invalid, GitHub evidence is incomplete, or a transport request fails
- **THEN** the CLI exits nonzero without retrying or emitting a snapshot state

#### Scenario: A caller passes the JSON flag

- **WHEN** a caller supplies `--json` with valid selectors
- **THEN** the CLI emits the same compact JSON as it would without the flag

### Requirement: Seven classified snapshot states

The CLI SHALL report one state from the evidence. It SHALL evaluate definitive CI step failures, unresolved review threads and active work before verifying runner outages. It SHALL fetch runner-acquisition annotations only after ruling out `AIKIDO_THREAD` and `RUNNING`. A definitive CI step failure excludes a single failed job named exactly `verify` in a run with a possible runner-acquisition outage in that same run.

#### Scenario: A PR is clean

- **WHEN** all required checks succeed, all observed optional checks succeed or skip, no unresolved threads remain, and GitHub reports a clean merge state
- **THEN** the snapshot reports `CLEAN`

#### Scenario: Checks are active

- **WHEN** checks or workflow runs are active or queued
- **THEN** the snapshot reports `RUNNING` with OS, elapsed minutes and active step for observable active jobs

#### Scenario: All failed jobs in a run failed to acquire a runner

- **WHEN** failed or cancelled jobs have empty step lists and GitHub runner-acquisition failure annotations and there is no competing failure or active work
- **THEN** the snapshot reports `RUNNER_OUTAGE_RERUNNABLE` with literal `gh run rerun <id> --failed` advice for each affected run

#### Scenario: A verification aggregate fails after a runner acquisition outage

- **WHEN** a single failed job whose Actions name exactly matches the case-sensitive string `verify` in a run has one or more failed or cancelled siblings with empty steps and bound GitHub Actions runner-acquisition failure annotations
- **AND** all other job and check failures are accounted for by verified runner outages or their affected aggregates, and no active work or unresolved threads take precedence
- **THEN** the snapshot reports `RUNNER_OUTAGE_RERUNNABLE` with the run ID, the verified outage jobs and literal `gh run rerun <id> --failed` advice for each affected run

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

- **WHEN** unresolved security or other review threads exist without a definitive higher-priority CI step failure
- **THEN** the snapshot reports `AIKIDO_THREAD` with available file, line and bounded summary

#### Scenario: A measured CI step fails

- **WHEN** a non-aggregate job has a failing step, two or more `verify` jobs in one run have failed steps, or a failed `verify` aggregate lacks verified same-run runner-outage evidence that accounts for the failures
- **THEN** the snapshot reports `REAL_CI_FAILURE` with the job and failed step names

#### Scenario: An unresolved thread precedes possible aggregate outage verification

- **WHEN** an unresolved review thread and a possible outage behind a failed aggregate coexist without a definitive CI step failure
- **THEN** the CLI reports `AIKIDO_THREAD` and makes zero check-run annotation requests

#### Scenario: Active work precedes possible aggregate outage verification

- **WHEN** active work and a possible outage behind a failed aggregate coexist without a definitive CI step failure or unresolved review thread
- **THEN** the CLI reports `RUNNING` and makes zero check-run annotation requests

#### Scenario: An active rollup entry lags a terminal Actions job during outage verification

- **WHEN** all exact-head Actions runs and jobs are terminal and stopped work needs runner-outage verification
- **THEN** an active rollup entry whose details URL matches the exact URL of a terminal job in the observed attempt does not defer outage verification
- **AND** every terminal failure still requires evidence before rerun advice

#### Scenario: A verification aggregate is cancelled before any steps run

- **WHEN** a settled run has a single job named exactly `verify` and that job is cancelled with zero steps
- **THEN** outage verification exempts that job from its own runner-acquisition annotation only if a sibling job in the same run has verified runner-acquisition outage evidence

#### Scenario: Only the rollup shows active checks

- **WHEN** the rollup shows active checks that still require reporting and Actions shows no active jobs or runs
- **THEN** the snapshot reports `RUNNING` with the check names and statuses in `activeChecks` and an empty `jobs` array

### Requirement: PR snapshot CLI help
The standalone PR snapshot CLI SHALL support help without a live transport.
#### Scenario: Display snapshot usage
- WHEN invoked with `--help` alone
- THEN it prints usage to stdout, exits zero and makes no GitHub or status-page calls
