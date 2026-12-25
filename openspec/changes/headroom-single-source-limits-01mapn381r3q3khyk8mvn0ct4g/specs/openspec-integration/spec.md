## MODIFIED Requirements

### Requirement: Bounded mechanical companions
Allow only declared package-scoped mechanical edits. Root AGENTS.md SHALL list wiki-delivery-sync pins.
#### Scenario: Required companion
- WHEN scoped skill needs allowed version/inventory edit
- THEN preflight names assertion, checks old/new metadata
#### Scenario: Unauthorized drift
- WHEN unrelated or materially out of scope
- THEN stop for new authority

#### Scenario: Resolve declared pins
- WHEN looking up a package version through the root mechanical companion list
- THEN resolve the listed marketplace and canonical skill files without duplicating version numbers in contributor instructions

### Requirement: OpenSpec delivery package headroom
Delivery SHALL ship ≤60 files, scripts ≤50,000 B (warn at 46,000 B). Current and projected specs SHALL warn at 38,250 bytes and fail above 45,000 bytes.
The separate packaged `delivery-status.mjs` preflight retains its 50-file limit until migration in Phase 2 (`headroom-single-source-limits`).

#### Scenario: Verify the refactored distribution
- WHEN the repository candidate gate checks a Delivery package with at most 60 files and all byte limits satisfied
- THEN it SHALL report zero inventory or byte failures and issue an advisory inventory warning from 46 files onward. Byte warnings still apply. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths

#### Scenario: A limit blocks clear design
- WHEN a byte or file-count cap would force unclear prose or identifiers, missing invariants, ad hoc indentation or unrelated logic in one file
- THEN contributors SHALL preserve quality by splitting along domain boundaries, extracting helpers or revising the cap mechanism

#### Scenario: Phase 2 inventory migration
- WHEN packaged feasibility measures Delivery and Autonomous Implementation Review after migration
- THEN it SHALL accept up to 60 files each and reject overflow without depending on repository files

### Requirement: Candidate headroom reporting
Candidate JSON SHALL keep `warnings`+package/size `headroomAlerts`. Project delta UTF-8 archive bytes; combine only passes. Warn at 38,250 B, fail >45,000 B. Bar CI publish pin/shard coverage/guide test-path drift. Scoped linked-worktree Drivers SHALL run `AGENTS.md` targeted gates.
#### Scenario: Headroom targets met
- WHEN no package/size warnings
- THEN empty headroomAlerts
#### Scenario: Detect pre-push drift
- WHEN projection bound/matrix drift/missing root/top-level doc test path
- THEN list spec/matrix/guide path
#### Scenario: Resolve guide-relative test links
- WHEN guide test link via `./`/`../`
- THEN use guide dir
#### Scenario: Read matrix assertions from JavaScript
- WHEN comments/quotes in matrix tests
- THEN keep token boundaries, check static assertions vs CI

#### Scenario: Shared repository limits
- WHEN checking a candidate, projecting an archive or preparing review
- THEN repository tools SHALL use `scripts/limits.json` and apply the common skill byte budget without exact-size exceptions

#### Scenario: Inherited instructions and entry points
- WHEN candidate and review inspect nested instructions and packaged skills
- THEN report cumulative ancestor bytes and skill lines. Candidate SHALL warn from 24,576 bytes and at 500 lines, fail above 32,768 bytes or 500 lines, and reject sibling CLAUDE.md or GEMINI.md over 512 bytes
