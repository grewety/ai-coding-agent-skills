## MODIFIED Requirements

### Requirement: Private records binding
Project bindings SHALL accept an optional absolute `records_root` and platform-specific `records_root_win32`, `records_root_linux`, and `records_root_darwin` in private _meta/local.md with portable POSIX and Win32 path validation and reject control characters and backticks.

#### Scenario: Legacy binding
- **WHEN** records_root is omitted
- **THEN** use the private wiki self-project resolver for the verified self-project and otherwise use ADR 005 standalone state defaults for the platform and report unavailable evidence as null with a diagnostic; existing bindings remain valid and local.md remains gitignored. Platform-specific keys have the same `rootKey` precedence and plain fallback as `repository_root_*` and `openspec_store_root_*` in `scaffold-paths.mjs`. Multi-project snapshots exclude the global `OPENSPEC_DELIVERY_RECORDS_ROOT` override from per-project defaults.

#### Scenario: Shared Windows and WSL2 binding
- **WHEN** a shared `_meta/local.md` has Windows and Linux records root variants, or a root is foreign-platform, missing, or unusable
- **THEN** select the local variant with the same precedence; unavailable roots affect only that project’s records-derived fleet fields, which are null with a diagnostic, and never throw or invalidate `readBindings` for wave-plan, reconcile, rotation, or heartbeat.

#### Scenario: Offline self-project discovery
- **WHEN** global RECORDS_ROOT and OPENSPEC_DELIVERY_RECORDS_ROOT point elsewhere
- **THEN** fleet SHALL ignore both and resolve private settings and rows entirely in process without writes, subprocesses or vault code
- **AND** invalid or foreign-only selections yield null records observations and a diagnostic without disturbing lane or bus counts

#### Scenario: Shared private records
- **WHEN** distinct canonical vaults share a canonical self-project records root through a copied ID or explicit binding
- **THEN** every affected row SHALL return null for inbox.pending_notes, train and budget with records-root-shared identifying only peer aliases
- **AND** retain independent lane and bus counts without exposing paths, IDs or note contents

#### Scenario: Old shared state
- **WHEN** fleet finds unattributed state in the old wiki namespace
- **THEN** emit one legacy-wiki-records-unattributed advisory per distinct legacy store across the snapshot and exclude that evidence from scoped totals
- **AND** omit this advisory when no such state exists
