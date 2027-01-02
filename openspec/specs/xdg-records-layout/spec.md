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

### Requirement: Private wiki self-project records identity

Vault-aware readers and writers SHALL recognize a verified projects/wiki/PROJECT.md with type project even without project_key. Only its default records namespace SHALL change. Configuration, intake-runtime.json, cache, vault bus and ordinary standalone projects SHALL retain their paths.

#### Scenario: Independent clones and aliases
- **WHEN** two independent vaults have identical basenames, tracked metadata, no private IDs and no root overrides
- **THEN** each uses wiki- followed by the first 12 lowercase hexadecimal digits of SHA-256 of its canonical native vault path key
- **AND** aliases and junctions of the same vault yield the same key including Windows case normalization

#### Scenario: Private identity survives a move
- **WHEN** an unbound vault supplies private `settings.vault_id` in ignored `_meta/local.md` matching `^[a-z0-9][a-z0-9-]{0,63}$` exactly
- **THEN** the key SHALL survive a rename without writing identity to tracked files
- **AND** derive `wiki-${sha256('wiki-vault-id\0' + vaultId).slice(0, 12)}` using UTF-8, one NUL byte between the prefix and ID, and lowercase hexadecimal output.
- **AND** the shared test vector for `wiki-delivery-sync` and `driver-prompt.mjs` maps `alpha-01` to `wiki-998b4bc20326`.

#### Scenario: Invalid private identity
- **WHEN** an unbound vault supplies an empty, uppercase or 65-character ID
- **THEN** resolution SHALL fail without silently choosing a path-derived key

#### Scenario: Vault-specific pause observation
- **WHEN** only one of two independent vaults has a valid `wave-train.pause` in its effective wiki records root
- **THEN** `runContext` in `scripts/wiki-context.mjs` SHALL use the shared vault-aware resolver and report that pause only in the owning vault for both named and all-project views
- **AND** `references/runtime-provenance.md` SHALL describe the scoped default and explicit override behavior

#### Scenario: State base
- **WHEN** resolving the default key
- **THEN** use openspec-delivery/<key> below absolute XDG_STATE_HOME or the Unix state default, with a trailing state directory only for Windows local data including the profile fallback

#### Scenario: Explicit settings
- **WHEN** private bindings supply self-project roots
- **THEN** select native records_root_<platform> then plain records_root in [projects.wiki], then native settings.wiki_records_root_<platform> then plain settings.wiki_records_root
- **AND** reject unusable selected values and foreign-only sets without falling through to another source or default
- **AND** ordinary bindings still require repository identity and a distinct verified repository_root
