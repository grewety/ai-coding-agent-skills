## ADDED Requirements

### Requirement: Two-root plan identity
External freeze SHALL bind the code parent, store parent, plan commit and normalized native inventory to `planDigest`. The digest binds policy indirectly through the commit object pinned by `storeParentSha`, whose tree fixes the store policy files.

#### Scenario: Reject invalid custody
- **WHEN** a candidate changes a frozen input or edits code outside approved scope
- **THEN** admission fails even when the final diff hides a forbidden intermediate edit
