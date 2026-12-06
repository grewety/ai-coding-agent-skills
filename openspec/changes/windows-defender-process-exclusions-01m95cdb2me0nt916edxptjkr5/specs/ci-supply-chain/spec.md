# Spec Delta

## ADDED Requirements

### Requirement: Scope and verify Windows test process exclusions

If CI retains Defender process exclusions, it SHALL add only the exact Node, Git and Python executable paths used by the hosted Windows test job, restore its prior process exclusions after testing, and retain paired timing and security evidence. Offline verification SHALL enforce the Windows-only scope and exact allowlist.

#### Scenario: An exclusion escapes the hosted Windows test scope

- **WHEN** offline checks encounter a broadened guard, an extra executable, a wildcard, an image name without its full path or missing cleanup
- **THEN** the workflow contract check fails

#### Scenario: The paired experiment supports retention

- **WHEN** same-runner comparisons meet the predeclared wall-time targets and verify unchanged test outcomes and scope
- **THEN** the retained evidence includes the five slowest suites for each arm and the exclusion setup and restoration results

#### Scenario: The experiment fails its acceptance criteria

- **WHEN** timing, test parity, security or restoration cannot be verified against the approved design
- **THEN** CI retains its existing path exclusions without the proposed process exclusions
