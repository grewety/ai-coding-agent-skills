## ADDED Requirements

### Requirement: Diagnose brief link portability

For later, next, now and parked the wiki SHALL report depth-sensitive links by file and line, retaining strict broken-link and heading checks.

#### Scenario: Automatic repair
- **WHEN** prepending `../` on ship preserves the target of `../../PROJECT.md`
- **THEN** wiki-check advises that brief-ship rebases automatically and warns against manually entering `../../../PROJECT.md` in the active lane
- **AND** this info allows both `wiki-check --strict` and `brief-move --commit` to succeed

#### Scenario: Manual repair
- **WHEN** a valid sibling link like `peer.md` would break or change target even with the prefix
- **THEN** wiki-check emits a warning recommending a repo-relative path in backticks or a common-ancestor intra-vault link
- **AND** strict checks, committed moves and shipment reject the unresolved risk

#### Scenario: Wave readiness
- **WHEN** `wave-plan --readiness-lint` finds portability issues
- **THEN** readiness retains them even with empty Next or alongside missing-repository diagnostics
- **AND** an automatic repair alone is labeled advisory with the inspect-readiness `nextHint`, unchanged selection and no new blocker

### Requirement: Preserve verified destinations on shipment

The wiki SHALL verify containment with `safeVaultPath` and preserve target identity on shipment from all four active lanes and contributed under existing custody and contribution rules.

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

### Requirement: Serialize shipment fields safely

The wiki SHALL quote inserted and replaced YAML strings containing hashes or special punctuation.

#### Scenario: Literal values
- **WHEN** writing `Fix #42: [ready]` or `item#section` repeatedly
- **THEN** parsing returns the exact string without extra quotes
