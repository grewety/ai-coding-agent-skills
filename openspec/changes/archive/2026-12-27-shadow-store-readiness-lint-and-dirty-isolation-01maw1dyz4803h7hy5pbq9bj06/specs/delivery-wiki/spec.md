## ADDED Requirements

### Requirement: Check declared capabilities in their owning store
Readiness lint SHALL resolve `scope_specs` against the verified external store, guarded vault shadow or standard product as applicable. Unsafe, conflicting or unverifiable evidence SHALL block selection without fallback.

#### Scenario: Capability lookup
- **WHEN** a Next brief declares a capability
- **THEN** only an absent `openspec/specs/<cap>/spec.md` in the owning store warrants a missing-spec warning, regardless of mirrors

### Requirement: Isolate unrelated edits during project planning
Read-only `wave-plan --project <name>` SHALL tolerate confirmed sibling-only vault dirt. Diagnostics SHALL use exact repository-relative paths.

#### Scenario: Sibling move
- **WHEN** only another project's brief moved in a shared vault
- **THEN** scoped planning continues with both paths in text and structured warnings even without lint and leaves the edits untouched

#### Scenario: Relevant changes
- **WHEN** either move endpoint or any dirty path affects the target, shared files or product
- **THEN** block and identify blocking paths. Uncertain classification also blocks

#### Scenario: Strict callers
- **WHEN** sibling edits exist during vault-wide `wave-plan` or `reconcile`
- **THEN** retain full primary checkout checks and report exact relative dirty paths

#### Scenario: Existing safeguards
- **WHEN** running `wiki-check` or mutating transitions
- **THEN** preserve existing checks, including touched-path protection for committed transitions
