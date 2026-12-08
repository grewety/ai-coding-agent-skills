## MODIFIED Requirements

### Requirement: Deterministic native CI job shards

The native verification route SHALL cover every file in the discovered
`tests/*.test.mjs` inventory exactly once per operating system, using one
Ubuntu job, two macOS jobs and eight Windows jobs. Each job SHALL execute its
selected files through the existing platform fixture scheduler and run the
distribution build. The required `verify` check SHALL require every native
matrix job to pass when the native route is selected.

#### Scenario: Complete native matrix

- **WHEN** a pull request or push takes the native route
- **THEN** each operating system runs its complete test inventory across its jobs
- **AND** the required check fails if any selected matrix job fails

#### Scenario: Balanced Windows CI estimates

- **WHEN** the current Windows test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the eight heaviest files occupy distinct shards
- **AND** each shard estimates less than 270 seconds in the two-lane whole-file model

#### Scenario: Balanced macOS CI estimates

- **WHEN** the current macOS test inventory is partitioned for native CI
- **THEN** the highest sum of per-file weights is at most 1.10 times the lowest
- **AND** the two heaviest files occupy distinct shards
- **AND** each shard estimates less than 360 seconds in the two-lane whole-file model

#### Scenario: Calibrate Windows shard estimates

- **WHEN** partitioning the eight Windows jobs for the current inventory
- **THEN** use the mean file wall times from Wave 27 runs `48071126217` and `48073800005`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Calibrate macOS shard estimates

- **WHEN** partitioning the two macOS jobs for the current inventory
- **THEN** use file wall times from the same Wave 27 runs in a 1:3 ratio favoring `48073800005`, rounded to the nearest 100 milliseconds
- **AND** exact coverage and determinism still apply

#### Scenario: Current shard calibration coverage

- **WHEN** checking the current test inventory
- **THEN** every discovered test file has both a Windows and a macOS calibrated weight

#### Scenario: Credit the hosted performance target

- **WHEN** the project assesses the 270-second native job wall-time target or the Wave 26 five-minute matrix target
- **THEN** it credits the target only after comparable hosted wall-clock measurements. The matrix target requires all eleven jobs below five minutes. Model each shard with the two-lane schedule that assigns files from heaviest to lightest to the lane with the least accumulated weight. The model excludes setup, build and contention
- **AND** two macOS jobs reduce overlap between contending macOS runners at the cost of more work per job. The approximately 338-second two-lane estimate and its guard are separate from the 270-second job and 300-second matrix hosted targets

### Requirement: Windows agent setup fixture resilience

Windows agent setup fixtures SHALL use bounded retries for transient cleanup locks and missing shim PID witnesses while preserving execution and settlement checks.

#### Scenario: Locked fixture directory

- **WHEN** recursive Windows fixture cleanup encounters a temporary EBUSY, EPERM or ENOTEMPTY
- **THEN** retry within a fixed budget and report a persistent error
- **AND** restore the original PATH before removal, including when removal fails

#### Scenario: Cold shim launch

- **WHEN** the Windows timeout probe returns without a descendant PID witness
- **THEN** retry with a fresh witness path and bounded backoff
- **AND** fail with attempt timing and launch progress if no attempt produces a witness

#### Scenario: Witnessed timeout

- **WHEN** the probe sees a descendant PID witness
- **THEN** require version discovery to report unavailable, elapsed time of at least 5,000 milliseconds and an ESRCH result when checking the PID

## ADDED Requirements

### Requirement: Focused verification for allowlisted main pushes

The workflow SHALL use focused Ubuntu verification for a nonempty main push diff confined to the same case-sensitive allowlist as pull requests, after verifying the checked-out event SHA and its ancestry from the nonzero previous SHA. The workflow SHALL use the native matrix when any eligibility check fails.

#### Scenario: Verified archive push

- **WHEN** a non-force push to `refs/heads/main` has valid event SHAs, verified ancestry and a nonempty allowlisted NUL-delimited diff
- **THEN** run the focused Ubuntu route

#### Scenario: Push cannot qualify

- **WHEN** a push is forced, its ref, SHAs, checkout or ancestry cannot be verified, Git fails, or the diff is empty, malformed or contains a disallowed path
- **THEN** run the full eleven-job native matrix
