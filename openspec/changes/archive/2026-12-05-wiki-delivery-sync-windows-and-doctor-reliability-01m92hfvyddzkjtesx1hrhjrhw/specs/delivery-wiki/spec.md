# Spec Delta

## MODIFIED Requirements

### Requirement: Verify portable wiki checkout identity
Wiki checkout and repository verification SHALL recognize equivalent Windows canonical paths and distinguish inaccessible custody from a verified remote identity mismatch. Wiki moves SHALL preserve source and destination custody during a bounded retry for transient Windows rename failures.

#### Scenario: Equivalent registered paths
- **WHEN** Git and the operating system report the same Windows checkout using different drive-letter casing, separators, or equivalent 8.3 short and long path spellings
- **THEN** accept the same canonical checkout while refusing traversal through symlinks or junctions
- **AND** accept equivalent short and long spellings whether Git or the private binding supplies the short spelling
- **AND** continue verifying the Git checkout root and expected repository origin

#### Scenario: Equivalent registered path during project registration
- **WHEN** an operator supplies a Windows 8.3 alias for the vault itself or repeats an existing project registration with an equivalent checkout alias
- **THEN** reject binding the vault to itself and accept the equivalent existing project binding
- **AND** preserve the private binding note bytes for the idempotent registration

#### Scenario: Denied access
- **WHEN** filesystem or Git inspection returns an access denial for a bound checkout
- **THEN** report access denial without asserting repository identity mismatch

#### Scenario: Transient or persistent rename failure
- **WHEN** an untracked wiki file move encounters transient Windows EPERM, EBUSY or EACCES
- **THEN** retry within a fixed bound while preserving collision checks and atomic replacement rules
- **AND** surface persistent failure without reporting a completed move

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL report missing Git commit identity and warn when the bound target declares dependencies but lacks installed modules. Opt-in readiness lint SHALL report unusable scope paths and unsequenced skill or capability overlaps in next briefs. Doctor SHALL distinguish skipped offline authentication from a requested online check.

#### Scenario: Fresh host
- **WHEN** the effective Git author name or email is unset or declared dependencies have no node_modules directory
- **THEN** report the missing identity or dependency installation as applicable before dispatch

#### Scenario: Conflicting next briefs
- **WHEN** doctor or wave-plan opts into readiness lint and two next briefs with no dependency overlap on a skill or capability
- **THEN** warn about the specific pair and overlap
- **AND** distinguish a missing path from a declared new file under an existing parent directory

#### Scenario: Shared category file
- **WHEN** two otherwise disjoint next briefs share a category-level file such as a declared `skills/<domain>/AGENTS.md` companion
- **THEN** readiness lint treats the file as a file and emits no skill package overlap for it

#### Scenario: No online opt-in
- **WHEN** reconcile, doctor or overlap-check runs without explicit online opt-in
- **THEN** issue zero network calls
- **AND** doctor does not spawn `gh` and reports authentication as skipped with guidance to use `--online`

#### Scenario: Offline baseline object is missing
- **WHEN** offline doctor inspects a partial clone missing a tracked baseline blob
- **THEN** report that the baseline evidence cannot be verified without invoking a Git transport

#### Scenario: Requested GitHub authentication check
- **WHEN** doctor runs with `--online`
- **THEN** report success for a successful `gh auth status` and an actionable warning when the command fails or cannot be started

#### Scenario: Online option discoverability
- **WHEN** an operator requests subcommand help for doctor or reconcile
- **THEN** document `--online` in the usage for the selected subcommand
