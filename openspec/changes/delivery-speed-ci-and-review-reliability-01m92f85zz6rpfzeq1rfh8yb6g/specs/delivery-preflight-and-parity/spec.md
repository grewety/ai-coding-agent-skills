## ADDED Requirements

### Requirement: Validated Windows CLI shim discovery

Native Windows agent discovery SHALL recognize validated .ps1, .cmd and .bat CLI shims alongside supported executables without weakening executable trust checks.

#### Scenario: Native package manager shim is installed

- **WHEN** a Windows PATH directory contains a trusted supported shim whose version can be observed
- **THEN** discovery reports the tool as available and identifies the observed entry point

#### Scenario: Shim fails validation

- **WHEN** a matching filename points to an unsafe or unvalidated entry point
- **THEN** discovery does not qualify that entry point

### Requirement: Explicit repository for PR watch

Delivery PR watch SHALL accept an explicit repository using the documented `--repo` syntax and describe that option in subcommand help. It SHALL preserve the read-only, exact-head polling contract.

#### Scenario: Repository selection outside the source checkout

- **WHEN** the operator supplies a supported repository and exact PR watch arguments
- **THEN** polling uses the requested repository and the existing exact-head checks without a GitHub mutation
