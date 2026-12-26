## MODIFIED Requirements

### Requirement: Preserve verified destinations on shipment

The wiki SHALL verify containment with `safeVaultPath` and preserve target identity on shipment from all four active lanes and contributed under existing custody and contribution rules. Before link validation and depth rebasing, shipment SHALL redirect relative links into the brief's missing shadow OpenSpec change directory to the unique matching sibling archive, preserving the path within the change. Both modes SHALL reject unsafe or ambiguous substitutions.

#### Scenario: Preview matches live shipment
- **WHEN** an active or duly verified contributed brief ships one level deeper
- **THEN** read-only dry run lists the move and ordered edits applied live, adding one `../` only where needed and verified, retaining spelling, fragments and titles

#### Scenario: Protected spans
- **WHEN** Markdown appears in frontmatter, fences or inline code, or targets external URLs or pure fragments
- **THEN** preview and live shipment exclude it from rewrites

#### Scenario: Invalid target
- **WHEN** a target is missing, different after rebasing or escapes directly, by encoding or via symlink
- **THEN** both modes refuse without outside reads or mutation and missing source files retain the failing `Broken Markdown link` diagnostic

#### Scenario: Conflict or failed validation
- **WHEN** `--expected-sha`, `--expected-head` or destination checks conflict, or `checkVault` rejects a plain or committed shipment
- **THEN** fail without committing, restoring original bytes and removing only owned writes when safe, preserving concurrent edits for reconciliation

#### Scenario: Archived change ships one level deeper
- **GIVEN** the project's `openspec/changes/<change_id>/` is absent and only `archive/YYYY-MM-DD-<change_id>/` contains the archived change under that changes directory
- **WHEN** a brief links to `../../openspec/changes/<change_id>/proposal.md#why` with a title
- **THEN** dry run shows the archive substitution followed by the extra `../` without writing
- **AND** live shipment produces `../../../openspec/changes/archive/YYYY-MM-DD-<change_id>/proposal.md#why` with the title intact and validates the archived destination

#### Scenario: Unique alternate archive name
- **WHEN** the active directory is absent and exactly one archive directory matches `*-<change_id>` with the requested nested file
- **THEN** both modes select that directory and preserve the nested path and fragment

#### Scenario: Active directory takes precedence
- **WHEN** the active directory exists alongside an archive
- **THEN** shipment keeps active targets and refuses missing active files even if archived copies exist
- **AND** links to other changes and already archived destinations receive only ordinary portability checks and rebasing

#### Scenario: No verified replacement
- **WHEN** an eligible link has no matching archive, multiple matches, a missing archived file, an invalid anchor, traversal or a symlink escape
- **THEN** preview and live shipment fail without mutation or outside reads, even if one of several matches contains the file
