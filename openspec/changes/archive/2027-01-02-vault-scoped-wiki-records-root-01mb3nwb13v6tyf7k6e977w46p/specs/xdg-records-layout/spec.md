## ADDED Requirements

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
