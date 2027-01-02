## MODIFIED Requirements

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, keep pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate
- THEN check exports/shared bytes/versions/links/runnable examples. Sync README/root+skill contracts/Claude+OpenSpec install/workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Warn at 45,000 UTF-8 bytes and fail above 100,000 for each current and projected spec. Keep archives/essential documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins plan/run/finish reviewer
- THEN keep exact policy/pins/captures/zero-waiver checks/authority. Defaults need adoption. Migration blocks admission/finish: verify/keep minimal exact field, document where used. Bar mixed/unknown replay schemas

### Requirement: OpenSpec delivery package headroom
All skill packages SHALL warn from 46 files and fail above 150. Root and packaged scripts SHALL warn from 50,000 bytes or above 900 physical lines and fail for size only above 120,000 bytes. Current and projected specs SHALL warn from 45,000 bytes and fail above 100,000 bytes.
The packaged `delivery-status.mjs` preflight SHALL carry the same package and script ceilings locally, verified against `scripts/limits.json`.

#### Scenario: Verify the refactored distribution
- WHEN the repository candidate gate checks a Delivery package with at most 150 files and all byte limits satisfied
- THEN it SHALL report zero inventory or byte failures and issue an advisory inventory warning from 46 files onward. Byte warnings still apply. Keep entrypoints/exports/exit codes/fields/fail-closed checks. No CLI on import. Direct guards resolve linked paths

#### Scenario: A limit blocks clear design
- WHEN a byte or file-count cap would force unclear prose or identifiers, missing invariants, ad hoc indentation or unrelated logic in one file
- THEN contributors SHALL preserve quality by splitting along domain boundaries, extracting helpers or revising the cap mechanism

#### Scenario: Phase 2 inventory migration
- WHEN packaged feasibility measures Delivery and Autonomous Implementation Review after migration
- THEN it SHALL accept up to 150 files each and reject overflow without depending on repository files

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and include package, byte-size and script physical-line warnings in `headroomAlerts`. Scripts above 900 physical lines trigger a `byte_caps` warning. Measure each delta's projected archive output in UTF-8 bytes. Combine only deltas whose individual projections pass.

The gate SHALL reject CI publish pin drift, test-shard coverage drift and guide test-path drift. Linked-worktree Drivers SHALL run the targeted gates in the applicable `AGENTS.md` files.

#### Scenario: Headroom targets met
- **WHEN** there are no package, byte-size, script physical-line (>900 lines), or other headroom warnings
- **THEN** the candidate report contains an empty `headroomAlerts` array, `status: "passed"` for `packages`, `byte_caps`, `doc_test_paths`, `archive_projection`, and `recursive_cleanup_retries`, `packages[].details` (`files`, `skillBytes`, `skillMdLines`), and `byte_caps[].details` (`bytes`, `chainBytes`, `siblings`).

#### Scenario: Script physical-line advisory below byte warning
- **WHEN** an otherwise valid root or packaged script reaches 901 physical lines and remains below 50,000 bytes
- **THEN** `check-candidate.mjs` SHALL pass and emit the advisory line-count warning with `check: "byte_caps"` in both `warnings` and `headroomAlerts`.
- **AND** at 900 physical lines and fewer than 50,000 bytes, the same script triggers neither a line-count nor a byte-size warning.

#### Scenario: Check projected spec size
- **WHEN** the gate evaluates an individual or combined projection
- **THEN** it warns from 45,000 through 100,000 bytes and fails above 100,000 bytes.

#### Scenario: Detect pre-push drift
- **WHEN** a projection exceeds the byte ceiling, a CI publish pin changes unexpectedly, the test matrix loses coverage or a root or top-level guide references a missing test
- **THEN** the gate fails and identifies the affected spec, workflow, matrix or guide path.

#### Scenario: Resolve guide-relative test links
- **WHEN** a guide references a test through `./` or `../`
- **THEN** the gate resolves the path relative to the guide's directory.

#### Scenario: Read matrix assertions from JavaScript
- **WHEN** matrix tests contain comments or quoted strings
- **THEN** the gate preserves token boundaries and checks static assertions against the CI matrix.

#### Scenario: Shared repository limits
- WHEN checking a candidate, projecting an archive or preparing review
- THEN repository tools SHALL use `scripts/limits.json` and apply the common skill byte budget without exact-size exceptions

#### Scenario: Inherited instructions and entry points
- WHEN candidate and review inspect nested instructions and packaged skills
- **THEN** candidate and review reports SHALL show cumulative `AGENTS.md` chain bytes and the physical line count of each `SKILL.md` file.
- **AND** the candidate gate SHALL warn from 24,576 cumulative `AGENTS.md` bytes and fail above 32,768 cumulative bytes.
- **AND** for each `SKILL.md`, the gate SHALL warn at 500 physical lines and fail above 500 physical lines. The `SKILL.md` UTF-8 byte check SHALL warn from 20,400 bytes and fail above 24,000 bytes.
- **AND** the gate SHALL reject any sibling `CLAUDE.md` or `GEMINI.md` above 512 bytes.

#### Scenario: Exercise modularity thresholds
- **WHEN** Supervisor grows to 51 files, Wiki to 61 and a 901-line script reaches 120,000 bytes
- **THEN** report advisory pressure with paths, measurements and units, recommend splitting by domain and inspect the whole script for security and scope violations
- **AND** reject 151 files or 120,001 bytes even if no other check fails

#### Scenario: Preserve platform limits
- **WHEN** README reaches 16,000 bytes or 300 lines or a Claude description reaches 200 characters
- **THEN** accept equality and reject one additional unit in the corresponding gate (`doc_test_paths` rejects `README.md` above 16,000 UTF-8 bytes or 300 physical lines while `byte_caps` warns from 15,200 bytes; `tests/documentation.test.mjs` also verifies `README.md` bounds; `tests/claude-packaging.test.mjs` rejects Claude descriptions above 200 characters)
- **AND** when `README.md` and Claude descriptions remain below their warning thresholds, passing `byte_caps`, `doc_test_paths`, `tests/documentation.test.mjs`, and `tests/claude-packaging.test.mjs` results establish below-threshold compliance without requiring raw counts in `headroomAlerts`.

#### Scenario: Combined archive size
- **WHEN** individually passing deltas together project to 100,001 UTF-8 bytes for one capability
- **THEN** fail the combined projection and identify the capability. At 45,000 through 100,000 bytes advise a capability split without failing for size.
