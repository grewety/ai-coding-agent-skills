## ADDED Requirements

### Requirement: Review preparation deduplicates attachments
Review preparation SHALL omit an attachment already covered by the candidate diff or packet inventory and report the omitted paths in `deduplicatedAttachments` without reducing coverage or changing reviewed bytes.

#### Scenario: Redundant attachment
- **WHEN** an attachment is already included in the candidate packet inventory
- **THEN** preparation records its path and does not duplicate its bytes across packets

#### Scenario: Distinct attachment
- **WHEN** an attachment is not covered by the candidate inventory
- **THEN** preparation retains it in the review export under existing validation and coverage rules

### Requirement: Detached reviewer workspace automation preserves independence
Preparation SHALL offer automatic creation of a clean detached reviewer clone outside the target worktree and quarantine superseded clones without recursive deletion.

#### Scenario: Prepare a detached reviewer
- **WHEN** automatic detached workspace preparation is requested
- **THEN** it verifies a clean detached clone and workspace separation before review exposure

#### Scenario: Retire a superseded clone
- **WHEN** an identified superseded detached clone can be retired on the same filesystem
- **THEN** it is renamed into a private mode 0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine without deleting its contents

#### Scenario: Unsafe quarantine or separation
- **WHEN** safe separation, ownership or same-filesystem rename cannot be established
- **THEN** preparation stops without deleting or replacing the workspace
