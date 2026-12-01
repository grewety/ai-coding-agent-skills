# Native test-suite qualification

## ADDED Requirements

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
