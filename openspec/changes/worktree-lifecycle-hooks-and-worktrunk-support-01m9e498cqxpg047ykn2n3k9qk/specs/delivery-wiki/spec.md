## MODIFIED Requirements

### Requirement: Offline host discovery

The wiki and npm CLIs SHALL inventory local tools, multiplexers, SSH agent presence, registered projects, standalone defaults, private-note compliance and verification. Discovery SHALL be read-only and offline, bound direct version probes, and sanitize host configuration summaries.

#### Scenario: Inspect a local vault

- **WHEN** an operator requests `env-probe --json`
- **THEN** schema version 1 includes nullable workspaces and per-project worktree policy
- **AND** tracked or linked private notes yield no bindings
- **AND** Worktrunk inventory excludes WindowsApps aliases, verifies the version banner and reports the Herdr plugin observation
