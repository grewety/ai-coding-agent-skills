## MODIFIED Requirements

### Requirement: Wave-Train preflight
`--preflight` SHALL report PROJECT.md merge_authority, private 0700 RECORDS_ROOT, grant.json validity and _meta/local.md binding together in text or JSON without writes or dispatch. When a verifiable OpenSpec store binding is configured, it SHALL append a read-only `openspec_store` check appropriate to its mode and fail closed with redacted actionable remedies if unverifiable.

#### Scenario: Multiple blockers
- WHEN storage is missing or unsafe and the binding is missing
- THEN fail with redacted remedies for every failed or blocked check and leave the grant unread; if the vault or installed wiki helpers are unverifiable, return the existing four-check output unchanged without appending a store check.

#### Scenario: Ready
- WHEN all four checks pass, including claim and decision root matching, and any configured store check passes
- THEN exit zero without granting authority or skipping startup checks.

#### Scenario: No store binding
- WHEN no external, pointer, shadow or grant store binding is configured
- THEN preserve the existing four checks and their output compatibility.

#### Scenario: Bound external or pointer store is valid
- WHEN installed wiki store resolution establishes a consistent external or product shared/dedicated pointer binding, including a root-only binding resolved from store metadata or a valid optional grant ID, and a valid read-only registry lists that ID with an existing directory matching any bound root
- THEN report the store check as passing.

#### Scenario: Bound external or pointer store cannot be verified
- WHEN the store list fails or is malformed, the resolved ID is missing or unregistered, its registered path is stale, missing, inaccessible or not a directory, the registered root differs from a bound root, or a grant ID conflicts with a project, private local or product pointer binding
- THEN fail preflight with a redacted actionable remedy without writes or dispatch, including for root-only and pointer bindings.

#### Scenario: Shadow store is valid
- WHEN existing store ownership rules identify a shadow store through vault `projects/<project>/openspec/specs`, or through archive-only `projects/<project>/openspec/changes/archive` after final retirement without an external store, with no `grant.store_id`, and the vault-contained `projects/<project>/openspec` directory is usable
- THEN report the store check as passing without requiring a registry ID or store listing.

#### Scenario: Grant-bound shadow store matches
- WHEN `grant.store_id` is the sole ID binding, no external root, mode or repository pointer is configured, its unique valid registry entry resolves to the canonical vault project root, and the vault-contained `projects/<project>/openspec` directory is usable
- THEN report the store check as passing as a verified vault shadow store.

#### Scenario: Grant-bound shadow store cannot be verified
- WHEN a grant-bound shadow registration is missing, invalid or unusable, its root collides with the repository, vault root or another project, or its matching vault-contained `openspec` directory is unusable
- THEN fail preflight with a redacted actionable remedy without writes or dispatch; other registered roots follow external-store verification.

#### Scenario: Shadow store is unusable
- WHEN an identified shadow store's vault-contained `projects/<project>/openspec` directory is unusable
- THEN fail preflight with a redacted actionable remedy without writes or dispatch.
