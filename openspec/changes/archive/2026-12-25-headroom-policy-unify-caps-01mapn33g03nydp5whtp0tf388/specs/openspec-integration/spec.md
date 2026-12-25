## MODIFIED Requirements

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤60 files, scripts ≤50,000 B (warn at 46,000 B). Current and projected specs SHALL warn at 38,250 bytes and fail above 45,000 bytes.
The separate packaged `delivery-status.mjs` preflight retains its 50-file limit until migration in Phase 2 (`headroom-single-source-limits`).

#### Scenario: Verify the refactored distribution
- WHEN the repository candidate gate checks a Delivery package with at most 60 files and all byte limits satisfied
- THEN it SHALL report zero inventory or byte failures and issue an advisory inventory warning from 46 files onward. Byte warnings still apply. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths

#### Scenario: A limit blocks clear design
- WHEN a byte or file-count cap would force unclear prose or identifiers, missing invariants, ad hoc indentation or unrelated logic in one file
- THEN contributors SHALL preserve quality by splitting along domain boundaries, extracting helpers or revising the cap mechanism
