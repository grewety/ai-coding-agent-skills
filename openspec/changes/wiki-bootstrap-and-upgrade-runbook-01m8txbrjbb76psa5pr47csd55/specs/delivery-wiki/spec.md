## ADDED Requirements

### Requirement: Record and inspect vault baseline provenance
The wiki lifecycle SHALL record portable, secret-free baseline provenance and expose verifiable offline baseline and drift information.

#### Scenario: Initialize provenance
- **WHEN** a clean vault is initialized with confirmation
- **THEN** tracked managed metadata records the skill version, deterministic package baseline revision and initialization time, with portable package-relative manifest paths such as `_meta/voice.md` and without machine-local absolute or host paths, usernames, hostnames or secrets

#### Scenario: Inspect and preview offline
- **WHEN** doctor or upgrade dry-run inspects a vault without network access
- **THEN** it reports the recorded baseline and the installed package baseline, identifies verifiable changes and customized files, and explicitly reports unknown or unavailable historical information without mutation

#### Scenario: Legacy or invalid provenance
- **WHEN** provenance is missing, malformed, unverifiable or inconsistent with available baseline evidence
- **THEN** the tool reports the uncertainty and guides manual reconciliation without claiming a verified baseline or silently overwriting files

#### Scenario: Confirm an ordinary legacy upgrade
- **WHEN** an operator confirms an ordinary upgrade of a manifest-only pre-provenance vault
- **THEN** the operation does not establish or change provenance metadata, even if the runtime upgrade succeeds

#### Scenario: Establish a legacy baseline separately
- **WHEN** a baseline-establishment preview identifies the installed skill version and deterministic candidate manifest and revision, verifies ownership and hashes only for runtime-manifest entries, and compares candidate paths to vault bytes
- **THEN** non-runtime starter documents such as `README.md` and `_meta/voice.md` remain user-owned and unmanaged; byte matches grant no authority to write them, and reported differences can be explicitly acknowledged as preserved customizations
- **AND** only separate explicit confirmation of that candidate baseline authorizes establishing it after unresolved runtime conflicts and unverifiable evidence are resolved and the package, ownership and vault snapshots are rechecked under the mutation lock
- **AND** cancellation, unresolved drift, missing evidence or changed snapshots leave original metadata bytes unchanged and require reconciliation and a fresh preview

#### Scenario: Reconcile a customized legacy starter document
- **WHEN** a legacy fixture has a clean verified owned runtime and a customized `README.md`, and the operator acknowledges the reported customization and separately confirms the previewed baseline
- **THEN** baseline establishment succeeds without changing the document bytes or treating it as managed; cancellation or unresolved runtime drift preserves the original metadata unchanged

#### Scenario: Deterministic baseline revision
- **WHEN** identical candidate file bytes are enumerated in different filesystem orders
- **THEN** the versioned canonical manifest yields the same exact baseline revision; a fixture with `a.txt` containing `alpha` followed by LF and `z.txt` containing `zeta` followed by LF yields `8cb41043e24a3c74a0ed7e06e2fdb6af954132fcf5a7770bf7205227f8faa3d5`

#### Scenario: Upgrade updates provenance
- **WHEN** a confirmed upgrade of a vault with verified provenance completes successfully after an applicable preview and source revalidation
- **THEN** the metadata records the new verified baseline and upgrade time; on failure it does not claim successful migration

### Requirement: Guide authorized bootstrap and migration
The wiki skill SHALL provide a portable agent-executable bootstrap and migration runbook and the operations guide SHALL provide copyable prompts with explicit authority boundaries.

#### Scenario: Bootstrap multiple projects
- **WHEN** an operator follows bootstrap guidance
- **THEN** it previews and separately confirms vault writes, guides project registration and optional configuration, separately previews and obtains authorization for each target repository, and explains local and optional online verification

#### Scenario: Migrate a customized vault
- **WHEN** an operator follows upgrade guidance
- **THEN** it inspects baseline and dry-run drift, guides safe manual merges and verification, and preserves customized files, briefs, decisions and private bindings

#### Scenario: Copy a prompt
- **WHEN** a reader copies either user-facing prompt
- **THEN** the text states that displaying it grants no write authority, previews precede writes, and vault and target-repository mutations require separate authorization

### Requirement: Preserve customization in baseline-aware upgrades
The lifecycle SHALL refuse unsafe upgrades and preserve existing content across preview and mutation.

#### Scenario: Modified or unowned content
- **WHEN** an upgrade encounters modified or unowned managed content or an unsafe path
- **THEN** it reports the conflict and refuses to clobber it, preserving existing vault data and guiding reconciliation

#### Scenario: Changes after preview
- **WHEN** the verified baseline, source or target changes between preview and a write
- **THEN** the operation fails closed without silently replacing the changed content or advancing provenance
