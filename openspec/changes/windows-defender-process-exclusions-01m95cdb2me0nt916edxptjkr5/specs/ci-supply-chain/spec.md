# Spec Delta

## ADDED Requirements

### Requirement: Scope and verify Windows test process exclusions

Only the hosted Windows test job SHALL add Defender process exclusions. It SHALL use four existing full paths under its toolchain roots: `node.exe`, `<GitRoot>\cmd\git.exe`, `<GitRoot>\mingw64\bin\git.exe` and the `python.exe` handed off via `GITHUB_ENV` and verified against resolved `python`. The job SHALL restore its prior process exclusions after testing. Offline checks SHALL enforce the Windows guard, exact allowlist and Python handoff.

#### Scenario: Apply and restore the job's exclusions

- **WHEN** the hosted Windows job passes exclusion setup and runs its test step
- **THEN** the job applies the four verified full paths for the test window and restores the prior process exclusions even if testing fails

#### Scenario: An exclusion escapes the hosted Windows test scope

- **WHEN** offline checks encounter a broadened guard, a fifth or unapproved executable, a wildcard, a bare filename, a missing or altered Python path handoff or missing cleanup
- **THEN** the workflow contract check fails
