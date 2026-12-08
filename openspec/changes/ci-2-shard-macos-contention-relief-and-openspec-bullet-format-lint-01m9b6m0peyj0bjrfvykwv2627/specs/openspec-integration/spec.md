## MODIFIED Requirements

### Requirement: Queryable identity metadata
Proposal/design/tasks/current specs SHALL use versioned YAML frontmatter. Validate delta paths independently without frontmatter. Digest identity/navigation in plan. Omit progress/approval/PR state.
#### Scenario: Identity and validation
- WHEN reading back issue
- THEN record full URL only in proposal. Reapprove subsequent edits
- WHEN archiving
- THEN preserve change identity and capability-only current specs. Query vault archives without a second tracker
- WHEN duplicate keys/bad types/unknown fields/path conflicts or delta frontmatter exist
- THEN fail read-only without repair/bypass

#### Scenario: Scenario list bullets
- WHEN checking current specs and active deltas
- THEN reject plain or bold WHEN, THEN or AND lines missing a `- ` bullet outside fenced code blocks
- AND skip archived deltas for this check
