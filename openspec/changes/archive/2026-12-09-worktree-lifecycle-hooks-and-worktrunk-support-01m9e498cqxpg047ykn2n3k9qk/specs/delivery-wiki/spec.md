## MODIFIED Requirements

### Requirement: Offline host discovery

The wiki and npm CLIs SHALL report versioned local inventory for tools, multiplexers, SSH agent presence, registered projects, standalone defaults, private-note compliance and verification. Discovery SHALL be read-only and offline, use bounded direct version commands, and expose only a sanitized host configuration summary.

#### Scenario: Inspect a local vault

- **WHEN** an operator requests `env-probe --json`
- **THEN** the CLI prints schema version 1 with null workspace and per-project worktree policy fields
- **AND** tracked or linked private notes yield no bindings
- **AND** reports version-verified Worktrunk and Herdr plugin presence, skipping WindowsApps aliases
