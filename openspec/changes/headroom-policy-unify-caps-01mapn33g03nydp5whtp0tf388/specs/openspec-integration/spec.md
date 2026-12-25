## MODIFIED Requirements

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤60 files, scripts ≤50,000 B (warn at 46,000 B). Current and projected specs SHALL warn at 38,250 bytes and fail above 45,000 bytes.
#### Scenario: Verify the refactored distribution
- WHEN candidate/affected gates
- THEN zero inventory/byte alerts. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths

#### Scenario: A limit blocks clear design
- WHEN a byte or file-count cap would force unclear prose or identifiers, missing invariants, ad hoc indentation or unrelated logic in one file
- THEN contributors SHALL preserve quality by splitting along domain boundaries, extracting helpers or revising the cap mechanism
