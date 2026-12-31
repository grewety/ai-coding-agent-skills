## ADDED Requirements

### Requirement: Standalone advisory review inputs

The portable reviewer SHALL support `review-dispatch.mjs --mode brief-dual|stage1|stage2|delta|second-opinion` with exactly one complete input form and required `--out <path>`. Every result SHALL contain `advisory: true` and `sealed_candidate_eligible: false`. No mode SHALL supply a sealed Stage 2 receipt or relax candidate admission.

#### Scenario: Review a brief
- **WHEN** reviewers receive `--brief <path>`
- **THEN** they receive the same delimited untrusted snapshot and the result binds raw file SHA-256 as `brief_sha256` and the wiki `brief-review-hash` digest as `brief_review_sha256`
- **AND** changing only lane metadata changes only the raw hash

#### Scenario: Review an exact range with earlier findings
- **WHEN** the caller supplies `--repo <dir> --base <sha> --head <sha>` and optional `--prior-findings <path>`
- **THEN** bind the exact commit pair and diff, include earlier findings when supplied with their byte digest `prior_findings_sha256`, and delimit all reviewed content as untrusted data
- **AND** a stage2 result remains ineligible for candidate verification

#### Scenario: Ambiguous input
- **WHEN** input forms are mixed, incomplete, unreadable or use unresolved or moving refs
- **THEN** reject before launch without writing a verdict

### Requirement: Advisory reviewer routing

Dispatch SHALL support sequential and parallel execution of one or more repeated `--reviewer <client:model:effort>` selections from qualified `claude`, `agy` and `codex` routes. Both brief-dual and second-opinion SHALL require at least two verified model families before launch and after substitution.

#### Scenario: Ineligible reviewer set
- **WHEN** there are no reviewers, an unknown identity, an unsupported client such as mcode or too few distinct families
- **THEN** reject the selection before launch even if the client labels differ

#### Scenario: Settled upstream failure
- **WHEN** the original process tree has settled after a verified rate limit (including 429), overload or model-unavailable failure
- **THEN** permit only an explicit `--fallback <client:model:effort>` within the authorized limits and only if the resulting reviewer set still satisfies family requirements

#### Scenario: Unsafe or unavailable recovery
- **WHEN** authentication fails, settlement is uncertain, output is malformed, a safety check fails or an eligible replacement is unavailable
- **THEN** stop with a nonzero exit, settle outstanding attempts and publish no verdict

### Requirement: Advisory read-only integrity

Each attempt SHALL use a fresh read-only conversation with stdin-only prompt transport. AgY SHALL use `--input-format stream-json --output-format stream-json`, explicit settings denying shell, write, URL and MCP tools and verified command denial. The dispatcher SHALL reject any forbidden activity or nonempty `permission_denials` or `denied_actions` without exception or fallback.

#### Scenario: AgY stream agrees
- **WHEN** ordered `text_delta` fragments concatenate exactly to the single terminal result text
- **THEN** validate that text as one JSON verdict before aggregation

#### Scenario: Unsafe stream or tool use
- **WHEN** the stream is truncated, malformed, has conflicting text or extra terminal events, command denial is unproved, or any event reports a denial or forbidden tool
- **THEN** fail closed without publication even if a result claims approval or reports a transient error

#### Scenario: Source changes during dispatch
- **WHEN** before and after checks on Linux, macOS or Windows differ for HEAD, index bytes or worktree content, including a same-status dirty file edit, or observation fails
- **THEN** invalidate the entire run without publishing or retrying

### Requirement: Atomic advisory verdict

The dispatcher SHALL retain each reviewer's model, family, duration_ms, verdict, findings and coverage_limitations. Each finding SHALL include severity, summary, location and detail. The aggregate SHALL preserve findings and coverage limitations in reviewer order and emit APPROVE only for unanimous approval with zero blockers, otherwise REQUEST_CHANGES for complete valid reviews.

#### Scenario: Parallel completion
- **WHEN** reviewers finish in reverse order and one requests changes or reports a blocker
- **THEN** the aggregate is REQUEST_CHANGES with the same ordered evidence as sequential execution

#### Scenario: Safe publication
- **WHEN** every required review approves without blockers and integrity checks pass
- **THEN** atomically publish one complete APPROVE JSON file at the new external destination

#### Scenario: Unsafe destination
- **WHEN** the output traverses a symlink or junction, lies inside a source worktree or Git metadata, or already exists or appears during publication
- **THEN** refuse the write and preserve existing bytes
