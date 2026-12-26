## ADDED Requirements

### Requirement: Wave-Train preflight
`--preflight` SHALL report PROJECT.md merge_authority, private 0700 RECORDS_ROOT, grant.json validity and _meta/local.md binding together in text or JSON without writes or dispatch.

#### Scenario: Multiple blockers
- WHEN storage is missing or unsafe and the binding is missing
- THEN fail with redacted remedies for every failed or blocked check and leave the grant unread.

#### Scenario: Ready
- WHEN all four checks pass, including claim and decision root matching
- THEN exit zero without granting authority or skipping startup checks.
