# Spec Delta

## ADDED Requirements

### Requirement: Preserve checked scaffold content
Vault lifecycle mutations SHALL preserve concurrent user edits, validate repository identities and preserve customized project content during migration.

#### Scenario: Snapshot changes before mutation
- **WHEN** init's collision-checked snapshot or upgrade's verified manifest or source hashes change before the corresponding write under the scaffold lock
- **THEN** stop with a deterministic error without overwriting the changed user content
- **AND** an external edit after the last check is preserved at the mutation boundary, or the operation fails closed without replacing that target when atomic conditional replacement cannot be guaranteed

#### Scenario: Distinct host-qualified identities
- **WHEN** registering repositories with the same owner/name on different effective hosts
- **THEN** permit both distinct identities

#### Scenario: Duplicate host-qualified identity
- **WHEN** registering a repository whose effective host and owner/name match an existing binding
- **THEN** reject the duplicate identity

#### Scenario: Invalid present repository host
- **WHEN** registering an otherwise unused identity with a present repository_host that is null, empty or malformed
- **THEN** reject each invalid value instead of defaulting it

#### Scenario: Legacy host migration
- **WHEN** a hostless legacy binding is migrated to a host-qualified private binding
- **THEN** preserve customized PROJECT.md and TRAIN.md bytes

### Requirement: Detect overlapping work against verified identity
Overlap checks SHALL verify project identity and inspect all matching verified proposal evidence, including canonical spec paths.

#### Scenario: Project identity missing or inconsistent
- **WHEN** PROJECT.md is missing or its identity disagrees with an existing private binding, including a removed repository field
- **THEN** reject the check instead of treating the project as vault-only

#### Scenario: Multiple matching worktrees
- **WHEN** distinct verified worktrees for one change contain conflicting proposal evidence
- **THEN** reject the conflict or require an explicitly selected authoritative worktree rather than trusting inventory order

#### Scenario: Spec scope and path scope overlap
- **WHEN** one brief declares a scope_specs capability and another edits a path in its canonical openspec/specs/<capability>/ directory
- **THEN** report the overlap

### Requirement: Reconcile verified repository and checkout state
Reconciliation SHALL keep host-qualified remote queries and checkout availability distinct from the existence of a primary HEAD.

#### Scenario: Remote provider
- **WHEN** a verified repository uses a supported GitHub host
- **THEN** use that host in the repository selector for issue and pull request queries

#### Scenario: Unsupported remote provider
- **WHEN** a verified repository uses an unsupported provider
- **THEN** leave remote verification pending and issue no supported-provider query for that repository

#### Scenario: Unborn primary checkout
- **WHEN** a verified primary checkout has an unborn HEAD and linked worktrees exist
- **THEN** enumerate the linked worktrees and flag mismatched brief worktree_head values

### Requirement: Report unsafe vault entries without losing findings
Vault inspection SHALL validate project keys and report tracked symlinks as structured unsafe-path findings while continuing remaining checks.

#### Scenario: Invalid project directory name
- **WHEN** an enumerated projects directory name violates the single-component project-key grammar, including a literal backslash on POSIX
- **THEN** reject it rather than resolving it as a different nested path

#### Scenario: Tracked symlink
- **WHEN** vault validation encounters a tracked symlink
- **THEN** include an unsafe-path finding and continue remaining checks

### Requirement: Keep hardening portable and verifiable
The wiki skill SHALL preserve its supported platform behavior and security baseline while hardening its CLI.

#### Scenario: Verify hardened package
- **WHEN** the changed package is verified
- **THEN** every wiki-delivery-sync script is at most 55,000 bytes, focused deterministic regression tests cover the cases above, Linux, macOS and Windows behavior is preserved, changed-code OpenGrep reports zero findings, and comparison against verified main records zero added OpenGrep and skills-guard findings
- **AND** affected package and bundle version references and inventory assertions agree
