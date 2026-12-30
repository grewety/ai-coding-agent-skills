## MODIFIED Requirements

### Requirement: Detached reviewer workspace automation preserves independence

Preparation SHALL offer a clean detached clone outside source worktrees and shared Git metadata. It SHALL quarantine verified superseded clones by intact same-filesystem rename into unique owner-private destinations (0700 on POSIX), without recursive deletion.

#### Scenario: Detached clone

- **WHEN** automatic detached preparation is requested
- **THEN** verify workspace separation and a clean detached checkout at the candidate before exposure

#### Scenario: Superseded clone

- **WHEN** the verified superseded clone occupies the managed path `<cache>/worktrees/<change>-candidate`
- **THEN** rename it intact to `<cache>/trash/obsolete-<change>-<timestamp>-<uuid>/review-workspace` and move its ownership marker alongside as `review-workspace.json`

#### Scenario: Superseded unmanaged clone

- **WHEN** a verified superseded clone occupies an unmanaged workspace
- **THEN** rename it intact relative to the workspace parent at `openspec-trash/obsolete-<change>-<timestamp>-<uuid>` and move its marker alongside with the same unique basename and a `.json` suffix

#### Scenario: Unsafe quarantine

- **WHEN** either layout lacks proof of separation, private ownership of clone, marker or quarantine, matching workspace and detached target identity, or same-filesystem rename safety
- **THEN** stop without deleting or replacing the workspace

#### Scenario: Unowned changes

- **WHEN** the clone contains unowned changes or a recorded attachment is missing or differs from its recorded hash
- **THEN** refuse retirement and preserve the original workspace
