# Spec Delta

## ADDED Requirements

### Requirement: Scope and verify Windows test process exclusions

If CI retains Defender process exclusions, the hosted Windows test job SHALL use only four existing paths under its toolchain roots: `node.exe`, `<GitRoot>\cmd\git.exe`, `<GitRoot>\mingw64\bin\git.exe` and the `python.exe` handed off via `GITHUB_ENV` and verified against resolved `python`. CI SHALL restore prior process exclusions and retain comparable timing and security evidence. Offline checks SHALL enforce the Windows guard, exact allowlist and Python handoff.

#### Scenario: An exclusion escapes the hosted Windows test scope

- **WHEN** offline checks encounter a broadened guard, a fifth or unapproved executable, a wildcard, a bare filename, a missing or altered Python path handoff or missing cleanup
- **THEN** the workflow contract check fails

#### Scenario: The hosted comparison supports retention

- **WHEN** at least two candidate PR runs on fresh `windows-latest` VMs meet the predeclared wall-time targets against the retained default-bound runs of the same runner class and verify unchanged test outcomes and scope
- **THEN** the retained evidence includes the five slowest suites per candidate and baseline run and the exclusion setup and restoration results

#### Scenario: The experiment fails its acceptance criteria

- **WHEN** timing, test parity, security or restoration cannot be verified against the approved design
- **THEN** CI retains its existing path exclusions without the proposed process exclusions
