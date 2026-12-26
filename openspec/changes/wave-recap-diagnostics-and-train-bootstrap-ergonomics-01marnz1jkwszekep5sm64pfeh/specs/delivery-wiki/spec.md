## ADDED Requirements

### Requirement: Recap inputs
The wiki SHALL print matching v1 templates without writes and default new briefs to `scope_specs: none`.

#### Scenario: Empty scope
- WHEN frontmatter or prose declares `none`
- THEN overlap checks ignore it.

#### Scenario: Bad evidence
- WHEN verification, friction or shipped scope fails
- THEN report bad fields, expected formats and fixes for missing `scope_specs` without values or private paths.
