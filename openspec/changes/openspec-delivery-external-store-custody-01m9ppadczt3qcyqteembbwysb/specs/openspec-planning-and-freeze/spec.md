## ADDED Requirements

### Requirement: Two-root plan identity
External freeze SHALL bind the code parent and store parent, plan commit, policy and normalized native inventory to the approved digest.

#### Scenario: Reject invalid custody
- **WHEN** a candidate changes a frozen input or edits code outside approved scope
- **THEN** admission fails even when the final diff hides a forbidden intermediate edit
