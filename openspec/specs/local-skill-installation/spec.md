---
metadata_version: 1
artifact: spec
capability: local-skill-installation
---
# local-skill-installation Specification

## Purpose

Define safe user-scoped installation and explicit retirement of this
project's local Agent Skills packages across supported local clients.

## Requirements

### Requirement: User-scoped native client installation
The local installer SHALL route each selected native client's eligible portable packages using verified user-global discovery paths. A client without verified shared discovery SHALL receive its dedicated route, or a verified compatible copy already planned for the same package. The installer SHALL NOT use the current project directory as an installation destination.

#### Scenario: Existing Claude Code configuration
- **WHEN** the user's `.claude` configuration directory exists and Claude Code is selected by default or explicitly
- **THEN** each eligible portable package is installed at `~/.claude/skills/<skill-name>/`
- **AND** no `.claude/skills` directory is created below the checkout

#### Scenario: Existing Codex configuration
- **WHEN** the user's `.codex` configuration directory exists and Codex is selected by default or explicitly
- **THEN** each eligible portable package is installed at `~/.agents/skills/<skill-name>/`
- **AND** no `.agents/skills` directory is created below the checkout

#### Scenario: Antigravity meets the shared discovery threshold
- **WHEN** Antigravity is explicitly selected, `~/.gemini` exists, and a noninteractive version query verifies the installed release is at least 1.5.20
- **THEN** Antigravity uses `~/.agents/skills/<skill-name>/` for portable packages
- **AND** both preview and live plan output report the verified version, minimum version, and selected route

#### Scenario: Antigravity is older or cannot be verified
- **WHEN** the selected Antigravity release is below 1.5.20, or its executable or version is missing, unreadable, or unverified
- **THEN** Antigravity uses `~/.gemini/config/skills/<skill-name>/` for portable packages
- **AND** both preview and live plan output report the version or verification failure, minimum version, and fallback route

#### Scenario: Antigravity-only home after shared installation
- **WHEN** a qualified Antigravity install creates `~/.agents` in a home with `~/.gemini` and no `~/.codex`
- **THEN** a subsequent default run omits Codex, and explicit Codex selection fails detection
- **AND** the installer does not create `~/.codex`

#### Scenario: Grok with no planned Claude Code copy
- **WHEN** Grok is explicitly selected and a portable package has no planned Claude Code copy
- **THEN** Grok uses `~/.grok/skills/<skill-name>/` for that package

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

### Requirement: Explicit retirement of legacy distribution packages
The installer SHALL remove a historical package only with explicit purge
authority. Its only retirement candidates SHALL be `application-records`,
`phased-plan-closeout`, `phased-plan-design`, `phased-plan-execution`,
`phased-plan-next`, `phased-plan-overview`, and `phased-plan-refactoring`.
Before removal it SHALL preserve the entire package and any matching managed
Hermes registration outside skill discovery.

#### Scenario: Default install retains historical package
- **WHEN** a historical package is present and purge authority is absent
- **THEN** the installer leaves that package and its registration unchanged

#### Scenario: Explicit purge retires a historical package
- **WHEN** explicit purge authority selects a present historical package
- **THEN** the installer moves the package to a backup location and removes its
  live installation
- **AND** a matching managed Hermes registration is backed up and removed from
  the active lock

#### Scenario: Unrelated skill remains installed
- **WHEN** a selected target contains a skill outside the historical package set
- **THEN** purge leaves that skill unchanged

### Requirement: Local-copy provenance remains truthful
Reviewed local copies SHALL be distinct from scanner-managed installs.
Fresh local Hermes registrations SHALL use the current canonical public well-known source.
Only explicit current-package updates or explicit retired-package purges SHALL
accept the exact former canonical entry at the expected managed install path:
replace with current on update; back up and remove on purge.
Mismatches SHALL conflict. Native installs/purges SHALL NOT claim Hermes
scanner approval or cross-host compatibility.

#### Scenario: Fresh local Hermes installation
- **WHEN** the local installer installs a selected package into a scratch Hermes
  profile without an existing managed registration
- **THEN** the registration uses the current canonical well-known identifier
- **AND** the registration remains community/unscanned local-copy provenance

#### Scenario: Exact legacy registration transition
- **WHEN** an explicitly authorized local-installer update finds a selected
  package registered at the exact former canonical well-known identifier and its
  expected managed install path
- **THEN** it replaces that selected registration with the current canonical
  identifier while preserving the package's local-edit, collision, backup, and
  scanner safeguards

#### Scenario: Explicit purge of legacy-registered retired package
- **WHEN** an explicitly authorized local-installer purge selects a present
  retired historical package registered at the exact former canonical well-known
  identifier and its expected managed install path
- **THEN** the installer recognizes that registration as a managed legacy entry,
  backs up the complete package and its registration outside skill discovery, and
  removes the retired package and active lock entry without treating the former
  canonical identifier as a conflict

#### Scenario: Fresh install refuses orphaned legacy registration
- **WHEN** a default local-installer run without explicit `--update` authority
  encounters a selected package whose lock entry already exists at the exact
  former canonical well-known identifier (including when its package directory
  is absent)
- **THEN** the installer refuses before modifying that registration or any
  selected profile, requiring explicit `--update` authority to transition the
  legacy registration

#### Scenario: Conflicting source remains protected
- **WHEN** a selected package has a registration with any source, identifier, or
  install path other than the current managed value (or, during explicit
  `--update` of a current package or explicit `--purge` of a retired historical
  package, the exact former managed value at its expected install path)
- **THEN** the installer refuses before changing that registration or any selected
  profile

#### Scenario: Native client result
- **WHEN** the installer reports a native client installation or retirement
- **THEN** its usage output and documentation identify it as a local copy rather
  than a Hermes scanner-approved installation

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

#### Scenario: Dedicated Claude Code and Grok declarations
- **WHEN** both Claude Code and Grok are selected and a synthetic package declares `local-install-client: claude-code`
- **THEN** the plan credits only Claude Code and installs the package at `~/.claude/skills/<skill-name>/`, even though Grok can discover that path at runtime
- **AND** a separate synthetic package declaring `local-install-client: grok` is credited only to Grok and installed at `~/.grok/skills/<skill-name>/`

#### Scenario: Invalid native-client declaration
- **WHEN** a declaration is empty, has a wrong type, or names an unsupported native installation selector
- **THEN** the installer refuses before any writes to selected targets

### Requirement: Duplicate discovery preflight
The installer SHALL report same-package conflicts on known user-global discovery paths. A stale off-route copy for a selected client switching to a shared, reused, or explicitly dedicated route SHALL require explicit update to proceed. Off-route copies SHALL remain untouched by the current-package install or update. A clean plan SHALL create at most one discoverable copy per targeted agent for each eligible package under its verified discovery routes.

#### Scenario: Stale copy in an old client directory
- **WHEN** a selected Antigravity or Codex client has a portable package in its former or secondary dedicated directory and the shared copy is planned or present
- **THEN** dry-run identifies the client, package, both paths, and update requirement without writing
- **AND** a live run without update refuses all selected targets before writes
- **AND** an explicit update may proceed with a warning and leaves the stale copy intact for operator review

#### Scenario: Existing shared copy conflicts with an explicit dedicated route
- **WHEN** a selected shared-capable client has a name-matched shared copy for a package now declared for its dedicated route
- **THEN** the preview and live run apply the same stale off-route rules to that shared copy

#### Scenario: Mixed-client discovery after a clean install
- **WHEN** a clean plan includes Codex, Antigravity verified at 1.5.20 or later, Claude Code, and Grok
- **THEN** each portable package is scheduled once under `~/.agents/skills` for Codex and Antigravity and once under `~/.claude/skills` for Claude Code and Grok
- **AND** no portable copy is scheduled under `~/.grok/skills`, regardless of selector order
- **AND** when OpenCode is detected, it also warns that the shared and Claude Code copies can conflict for OpenCode

#### Scenario: Stale Grok copy in a combined plan
- **WHEN** the combined plan credits Grok to the planned Claude Code copy and a matching copy already exists under `~/.grok/skills`
- **THEN** the preview names the conflicting paths and the update requirement without writing
- **AND** a live installation without update refuses all selected targets before writes
- **AND** an explicit update can use the Claude Code route while reporting and preserving the off-route Grok copy

#### Scenario: Existing secondary-only conflict
- **WHEN** a selected Grok client already sees a matching package under `~/.claude/skills/` and its own dedicated copy is planned
- **THEN** the installer warns about both discovery paths and leaves the Claude Code copy untouched

### Requirement: Cross-host bundle discovery and routing

The distribution SHALL expose core-only portable, Codex and Cursor selectors and advertise only `openspec-development` in the Codex and Cursor catalogs with the Claude core version and ordered canonical paths. The Claude catalog SHALL retain all four discrete bundles. Workspace routes SHALL point to canonical skill files without copying instructions or granting execution authority.

#### Scenario: Catalog parity

- **WHEN** the core version or skill selection changes or an optional alias appears in a single-root catalog
- **THEN** parity tests fail until both single-root catalogs and all root selectors match only Claude core

#### Scenario: Workspace discovery

- **WHEN** a Cursor, Windsurf or Copilot pointer is checked
- **THEN** it resolves its intended canonical skill files and keeps optional operations subject to explicit opt-in

#### Scenario: Host ignores selection

- **WHEN** a client cannot honor an explicit selection
- **THEN** the guide directs Codex and Cursor users to explicit package directories or supported bundle ZIPs for optional skills and distinguishes host delegation from qualified independent review

### Requirement: Concise installation entry point
The distribution SHALL provide a root README of at most 300 lines and 16,000 UTF-8 bytes with host installation, a first change, external store guidance and all nine skills in four bundles. It SHALL preserve the Claude Desktop installation anchor and link to specialized guides for version pins, executable recipes and role boundaries.

#### Scenario: Check installation guidance offline
- **WHEN** a candidate exceeds either README limit or omits a required companion pin or worker handoff reference in environment preparation
- **THEN** local verification fails and identifies the affected document

### Requirement: First project onboarding and private workspace setup

The distribution SHALL provide a chronological sample project across the site and repository guides and distinguish package execution, vault-local execution and separately installed global commands. Setup prompts SHALL preserve explicit write and dispatch authority.

#### Scenario: New user follows the sample

- **WHEN** a reader follows the acme-notes quickstart
- **THEN** a flowchart and steps show host checks, core and optional skill installation before project initialization, the change worktree and optional sibling vault
- **AND** each command identifies its working directory and file effects or read-only behavior

#### Scenario: No global wiki installation

- **WHEN** documentation tests scan fenced command blocks in both guide trees
- **THEN** wiki command examples use npx @grewety/delivery-wiki or the initialized vault's node scripts/wiki.mjs unless explicitly qualified for global installation

#### Scenario: Agent prepares a supervised workspace

- **WHEN** a reader uses the setup prompts and synthetic vault frontmatter
- **THEN** host, OpenSpec, skills and vault setup start with inspection and require previews, ignore and index checks and explicit approval before private writes
- **AND** `_meta/local.md` stays gitignored and examples contain no secrets or real user home paths
- **AND** Orca (https://orca.dev/) and Herdr (https://herdr.dev/) prompts distinguish discovery from live qualification and separate dispatch authority including Windows Core where applicable

### Requirement: Published operator workflows and maintainer contracts

The distribution SHALL teach each user and operator workflow once in the existing 21-page site. Repository guides SHALL link to the owning sections and retain contributor contracts, security disclosures, mechanical pins, installation checks and stable anchors. Offline verification SHALL cover both the published instructions and retained obligations.

#### Scenario: Choose a host and configure a project
- **WHEN** a reader follows installation and project configuration
- **THEN** the site distinguishes multi-harness manifests and Kilo, Pi, skills.sh and SkillsLLM discovery from verified indexing or execution
- **AND** it explains detect-agents, setup.mjs, OpenSpec 2.4.1 skillsScope, githubCopilot, presets, lifecycle, openspec install and identity-only metadata with Dataview while keeping tasks.md authoritative

#### Scenario: Evaluate a public issue for a wave
- **WHEN** an operator consults issue-intake before a Wave-Train
- **THEN** the guide explains trusted_approvers, wave:approved, /wave-approve, wave:hold, /hold, source_issue_sha256 drift and pull request exclusion
- **AND** it separates intake from dispatch, asynchronous Decision Gate resolution and serialized Refinery integration

#### Scenario: Schedule portfolio observations
- **WHEN** a reader schedules heartbeat or portfolio-digest
- **THEN** the site explains external scheduling with Orca AutomationService, POSIX cron, systemd, Windows Task Scheduler and Hermes cron
- **AND** it distinguishes advisory output from explicit staging and separately authorized execution

#### Scenario: Isolate optional episodic memory
- **WHEN** a host operator considers Hindsight
- **THEN** the site describes Single-Bank URL locking at `/mcp/<repo-slug>/` and Multi-Bank `wiki-shared` access as tools-only external MCP configurations supplied by the host, with no runtime shipped by this documentation change
- **AND** it explicitly excludes host-local `_meta/local.md`, credentials including `HINDSIGHT_API_KEY` and private records from both memory access and ingestion
- **AND** it excludes Driver and Reviewer mounts and automatic auto_recall or auto_retain injection

#### Scenario: Resume after an interruption
- **WHEN** an operator reaches a proposal boundary, timeout or incomplete receipt
- **THEN** the site distinguishes propose-to-freeze from propose-to-finish-ready, describes the conditions for one timeout continuation and explains ADR 005 scratch retention and receipt recovery without replaying integrated work

#### Scenario: Follow an existing repository entry point
- **WHEN** offline checks examine a relocated walkthrough
- **THEN** the repository link resolves to its owner, content assertions follow the walkthrough and retained contract checks still apply
- **AND** the built site keeps its page inventory, plain headings, one-line source paragraphs, valid relative anchors and content security policy
