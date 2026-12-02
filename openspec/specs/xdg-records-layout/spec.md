---
metadata_version: 1
artifact: spec
capability: xdg-records-layout
---
# xdg-records-layout Specification

## Purpose

Maintain deterministic cross-platform standalone config, per-change verification state, ephemeral cache worktrees, quarantine staging, and seven-day TTL pruning outside target Git working trees.

## Requirements

### Requirement: Cross-platform standalone roots
The system SHALL resolve durable config, per-change state and cache roots outside the target working tree using explicit CLI options, then `OPENSPEC_DELIVERY_*` environment values, then applicable XDG values, then platform defaults.

#### Scenario: Platform defaults
- **WHEN** no override applies
- **THEN** Linux and macOS use `~/.config`, `~/.local/state` and `~/.cache`, and Windows uses APPDATA for config and LOCALAPPDATA for state and cache with user-profile fallbacks; each contains `openspec-delivery/<project>`, state uses `changes/<change_id>` and cache uses `worktrees` and `trash`.

#### Scenario: Windows profile fallbacks agree across packages
- **WHEN** APPDATA and LOCALAPPDATA are absent independently in Windows path fixtures
- **THEN** absent APPDATA yields `%USERPROFILE%\AppData\Roaming\openspec-delivery\<project>\` for config; absent LOCALAPPDATA uses `%USERPROFILE%\AppData\Local` as its base, and tests assert identical resolved config, change-state and scratch paths in both delivery and independent-review packages.

#### Scenario: Windows local data suffixes and equivalence
- **WHEN** LOCALAPPDATA is set or falls back to `%USERPROFILE%\AppData\Local`
- **THEN** state is `<base>\openspec-delivery\<project>\state\changes\<change_id>`, worktrees are `<base>\openspec-delivery\<project>\cache\worktrees`, and trash is `<base>\openspec-delivery\<project>\cache\trash`; tests in both packages assert that explicitly setting LOCALAPPDATA to `%USERPROFILE%\AppData\Local` yields exactly the same three paths as leaving it unset.

#### Scenario: Explicit pinned paths win
- **WHEN** a caller supplies a supported CLI path override alongside environment values
- **THEN** the CLI value is used deterministically and existing pinned runs remain usable.

#### Scenario: Config is durable
- **WHEN** a host configuration location is defaulted
- **THEN** it resides under standalone config and not the ephemeral records directory; an explicitly pinned legacy host configuration remains usable with a warning and is not migrated or deleted automatically.

### Requirement: Platform custody guards
The system SHALL enforce private 0700 directory and 0600 file modes on POSIX. On Windows it SHALL validate current-user profile containment and reject public or UNC roots unless explicitly pinned, require `core.longpaths=true` before creating long-named worktrees, and bound retries of transient EPERM, EBUSY and EACCES atomic rename failures.

#### Scenario: Unsafe default Windows root
- **WHEN** an unpinned resolved Windows root is public, UNC or outside permitted profile locations
- **THEN** the operation fails closed before writing.

#### Scenario: Transient rename failure
- **WHEN** a Windows atomic rename encounters a supported transient error
- **THEN** it retries within a finite bound and reports failure if the bound is exhausted; other errors are not silently ignored.

### Requirement: Sealed evidence and scratch lifecycle
The system SHALL group default verification outputs by change and stage detached review and gate workspaces and dependencies in cache. It SHALL retain compact sealed evidence in state and quarantine obsolete scratch by same-filesystem rename under `trash/obsolete-<change_id>-<timestamp>-*` after evidence sealing, preserving untracked files before clean Git worktree removal.

#### Scenario: Evidence not sealed
- **WHEN** evidence sealing or scratch custody cannot be verified
- **THEN** scratch is retained and cleanup stops without claiming completion.

#### Scenario: Successful finish cleans owned scratch
- **WHEN** finish completes successfully with an owned scratch worktree containing untracked files and sealed evidence
- **THEN** the worktree is deregistered and removed before finish reports completion, the untracked contents remain in `trash/obsolete-*`, and the sealed evidence remains readable in state.

### Requirement: Conservative expiry
The system SHALL provide `delivery-cli.mjs prune` with a seven-day default TTL and dry-run reporting for expired shipped change records and obsolete quarantine entries. It SHALL verify shipped time for records and use verified age and identity for quarantine; it SHALL protect active branches and worktrees, unshipped or ambiguous changes and configuration, and never follow symlinks outside resolved roots.

#### Scenario: Active or unverified change
- **WHEN** a change is active, unshipped, lacks a verified shipped timestamp, or cannot be classified safely
- **THEN** its records and associated quarantine are retained regardless of age.

#### Scenario: Dry run
- **WHEN** prune runs with `--dry-run`
- **THEN** it reports eligible and protected entries without changing them.
