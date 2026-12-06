# Local skill installation delta

## MODIFIED Requirements

### Requirement: User-scoped native client installation
The local installer SHALL use an evidence-backed capability table to route each selected native client's eligible portable packages to a shared user directory or a dedicated user directory. Clients without verified shared discovery SHALL use dedicated routes. The installer SHALL NOT use the current project directory as an installation destination.

#### Scenario: Existing Claude Code configuration
- **WHEN** the user's `.claude` configuration directory exists and Claude Code is selected by default or explicitly
- **THEN** each eligible portable package is installed at `~/.claude/skills/<skill-name>/`
- **AND** no `.claude/skills` directory is created below the checkout

#### Scenario: Existing Codex configuration
- **WHEN** the user's `.codex` or `.agents` configuration directory exists and Codex is selected by default or explicitly
- **THEN** each eligible portable package is installed at `~/.agents/skills/<skill-name>/`
- **AND** no `.agents/skills` directory is created below the checkout

#### Scenario: Existing Antigravity and Grok configurations
- **WHEN** the user's `.gemini` and `.grok` configurations exist and Antigravity and Grok are explicitly selected for the supported client baseline
- **THEN** their portable package destinations are `~/.agents/skills/<skill-name>/` for Antigravity and `~/.grok/skills/<skill-name>/` for Grok
- **AND** the installer adds no portable package to `~/.gemini/config/skills/`

#### Scenario: Absent native client
- **WHEN** a supported native client has no existing user configuration
- **THEN** the installer omits that client without creating its configuration or skill directory

#### Scenario: Unverified shared support
- **WHEN** shared discovery is unverified for a client such as Kilo
- **THEN** installation guidance uses its dedicated client directory
- **AND** recording OpenCode, Pi, or Kilo capabilities introduces no new installer selector or default target

### Requirement: Native client installation preserves package safety
The installer SHALL copy each complete canonical package once per eligible canonical destination. It SHALL preflight collisions across all selected targets, require explicit update authority to replace an existing package, preserve a replaced package outside skill discovery, and make no writes in dry-run mode.

#### Scenario: Complete package copy
- **WHEN** a package contains supported reference, script, template, or asset files
- **THEN** a native client installation contains the same complete package bytes under its flat skill-name directory

#### Scenario: Two selected clients share one canonical destination
- **WHEN** Codex and Antigravity select the same portable package in the same canonical shared directory
- **THEN** the plan and execution contain one physical operation for the package with both clients attributed
- **AND** dry-run reports the shared destination and both clients without creating files, staging directories, or backups

#### Scenario: Collision before copy
- **WHEN** any selected native client package destination already exists without explicit update authority
- **THEN** a live installation refuses before copying or replacing a package in any selected target
- **AND** a dry-run shows the collision and that execution would require update

#### Scenario: Explicit native update
- **WHEN** explicit update authority selects an existing native client package
- **THEN** the installer moves the complete previous package to that destination's `.skills-backups/<batch>/` before activating the replacement
- **AND** a shared destination yields one replacement and one backup per package

#### Scenario: Unsafe or changed paths
- **WHEN** an install destination or its parent is a symlink, overlaps canonical source, or resolves into the project checkout
- **THEN** the installer rejects the plan before any package is activated
- **AND** activation retains path and changed-destination checks after staging

#### Scenario: Activation stops after an earlier success
- **WHEN** activation fails after an earlier package operation completed
- **THEN** the installer reports partial progress and preserved backups without claiming the run was rolled back as a whole

## ADDED Requirements

### Requirement: Explicit native-client package routing
A package without a native-client declaration SHALL use the portable route. An explicit valid single-client declaration SHALL route the package only to that selected native client's dedicated user directory. Invalid declarations SHALL fail preflight. Existing Hermes package selection SHALL remain unchanged.

#### Scenario: Portable catalog
- **WHEN** a selected shared-capable client installs the current catalog
- **THEN** all nine packages use its shared route with no dedicated copy scheduled

#### Scenario: Targeted package with multiple clients selected
- **WHEN** a synthetic package declares Codex as its native client and Codex and Antigravity are both selected
- **THEN** the package is installed only at `~/.codex/skills/<skill-name>/` for native clients
- **AND** eligible portable packages still use `~/.agents/skills/`
- **AND** a selected Hermes profile still receives its normal categorized copy

#### Scenario: Invalid native-client declaration
- **WHEN** a declaration is empty, has a wrong type, or names an unsupported native installation selector
- **THEN** the installer refuses before any writes to selected targets

### Requirement: Duplicate discovery preflight
The installer SHALL report existing and planned same-package conflicts on known user-global discovery paths. A stale off-route copy of a selected shared client's eligible package SHALL require explicit update to proceed. Off-route copies SHALL remain untouched by the current-package install or update. Conflicts caused by required destinations SHALL be reported without suppressing a required copy.

#### Scenario: Stale copy in an old client directory
- **WHEN** a selected Antigravity or Codex client has a portable package in its former or secondary dedicated directory and the shared copy is planned or present
- **THEN** dry-run identifies the client, package, both paths, and update requirement without writing
- **AND** a live run without update refuses all selected targets before writes
- **AND** an explicit update may proceed with a warning and leaves the stale copy intact for operator review

#### Scenario: Existing shared copy conflicts with an explicit dedicated route
- **WHEN** a selected shared-capable client has a name-matched shared copy for a package now declared for its dedicated route
- **THEN** the preview and live run apply the same stale off-route rules to that shared copy

#### Scenario: Mixed-client discovery after a clean install
- **WHEN** a clean plan includes Codex, Antigravity, Claude Code, and Grok
- **THEN** portable packages are scheduled once in the shared directory and once in each required Claude Code and Grok directory
- **AND** the installer warns that Grok can also discover Claude Code's copy without omitting either required destination
- **AND** when OpenCode is detected, it also warns that the shared and Claude Code copies can conflict for OpenCode

#### Scenario: Existing secondary-only conflict
- **WHEN** a selected Grok client already sees a matching package under `~/.claude/skills/` and its own dedicated copy is planned
- **THEN** the installer warns about both discovery paths and leaves the Claude Code copy untouched
