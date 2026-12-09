## ADDED Requirements

### Requirement: Offline host discovery

The wiki and npm CLIs SHALL report versioned local inventory for tools, multiplexers, SSH agent presence, registered projects, standalone defaults, private-note compliance and verification. Discovery SHALL be read-only and offline, use bounded direct version commands, and expose only a sanitized host configuration summary.

#### Scenario: Inspect a local vault

- **WHEN** an operator requests `env-probe --json`
- **THEN** the CLI prints schema version 1 with null workspace and per-project worktree policy fields
- **AND** tracked or linked private notes yield no bindings

### Requirement: Agent-guided private onboarding

The wiki package SHALL guide agents to base private-note proposals on observed capabilities, preserve binding frontmatter, obtain approval for the proposed body, and recheck ignore, Git index and path safety before writing.

#### Scenario: Review an onboarding proposal

- **WHEN** an agent proposes a change to the private note
- **THEN** the operator sees the proposed diff before any write
- **AND** missing capabilities and pending verification are visible

### Requirement: Configuration overview

The wiki CLI SHALL print a configuration summary after confirmed initialization and a detailed report on demand. The report SHALL cover vault provenance and hooks, project pointers, local environment and note compliance, optional workspaces, and offline verification.

#### Scenario: Finish initializing a vault

- **WHEN** initialization writes the approved vault files
- **THEN** it prints a concise Configuration Overview Report with the detailed report command
