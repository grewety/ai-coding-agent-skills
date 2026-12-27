## ADDED Requirements

### Requirement: Protect shadow specs during dispatch and integration
The Supervisor SHALL preserve store custody for shadow and external projects. It SHALL NOT auto-delete product user files and SHALL NOT overwrite shadow specs without explicit diff verification.

#### Scenario: Guarded Driver
- **WHEN** preparing a guarded Driver brief
- **THEN** require all specs to stay in the wiki or external store and prohibit creating product `openspec/` under existing project policy and phase grants

#### Scenario: Stub appears after dispatch
- **WHEN** inspecting before integration, even without Next briefs
- **THEN** recheck the exact Driver checkout for untracked `openspec/`, including ignored or empty directories. On detection warn for inferred stores, block configured external stores and preserve files pending explicit diff verification
