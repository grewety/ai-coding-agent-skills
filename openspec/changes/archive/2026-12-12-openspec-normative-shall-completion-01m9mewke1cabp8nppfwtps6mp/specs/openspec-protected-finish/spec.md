## MODIFIED Requirements

### Requirement: Separate post-release skill sync
After canonical release or accepted non-deployed integration, `sync-skills` SHALL require explicit client/profile, revision and scope authority.
#### Scenario: Approved sync
- WHEN authorized
- THEN use the supported route with collision checks, backups and Hermes scanning or Codex copy provenance; verify bytes and versions against immutable source and load in a fresh session
- AND test with scratch profiles/homes and commit-pinned upstream
#### Scenario: Blocked sync
- WHEN authority is absent or drift, curator conflict, scans or collisions block sync
- THEN retain the installation and report options; target-project work SHALL NOT edit shared installations
