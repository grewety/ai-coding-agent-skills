## MODIFIED Requirements

### Requirement: Bounded Pages parity checking

The Pages parity CLI SHALL compare every built file using 1–32 concurrent workers, defaulting to eight and preserving per-file retries and timeouts.

#### Scenario: Configure the worker limit

- **WHEN** running the CLI with existing positional arguments
- **THEN** retain their meaning and accept either a fifth positional limit or `--concurrency`
- **AND** reject missing, invalid or conflicting limits before fetching

#### Scenario: Completion order varies

- **WHEN** files fail out of order
- **THEN** report failures in path order

#### Scenario: Read built Pages files through the guarded reader

- **WHEN** parity checks a file using the default reader and default file size limit
- **THEN** resolve the distribution root to its canonical path and enforce a 100 MiB read limit per file
- **AND** accept a directory alias for the distribution root and reject oversized artifacts before fetching the corresponding URL

#### Scenario: Audit Pages parity filesystem reads

- **WHEN** the local candidate gate checks a changed Pages parity script
- **THEN** include it in the dynamic filesystem sink audit and reject a direct read from a dynamic path

#### Scenario: Configure the API file size limit

- **WHEN** a caller supplies `maxFileBytes` to `verifyPagesParity`
- **THEN** pass the limit to the reader when it is a safe integer from 1 byte through 100 MiB
- **AND** reject invalid limits before reading or fetching any file
