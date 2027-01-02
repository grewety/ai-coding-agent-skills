---
metadata_version: 1
artifact: spec
capability: delivery-preflight-automation
---
# Delivery preflight automation

## Purpose

Make supported review preparation and delivery preflight reproducible across operating systems while preserving scope, custody and exact-revision proof.

## Requirements

### Requirement: Policy-bound review preparation

Review preparation SHALL generate schema-valid admission and cost-control artifacts from verified host and integrated policy pins and default to an exact detached verification workspace. Read-only Git status probes SHALL disable optional locks.

Explicit approved inputs SHALL take precedence over generated defaults. Preparation SHALL confer no launch authority.

#### Scenario: Prepare a qualified review
- **WHEN** a caller supplies independently verified host and policy inputs with remaining authority
- **THEN** preparation emits replayable records respecting token, round and packet ceilings and leaves the source checkout evidence unchanged

#### Scenario: Reject invalid inputs
- **WHEN** policy, host pin, admission or exact workspace evidence fails verification
- **THEN** preparation fails before any paid review launch

#### Scenario: Preserve explicit approval and launch checks
- **WHEN** a caller supplies explicit approved inputs and prepares a review without separate launch authority
- **THEN** preparation preserves those inputs and the launch is refused

### Requirement: Review boundaries and packet feasibility

New charter-v1 requests SHALL include the read-only sandbox limitation. Offline preparation SHALL size cumulative packet headroom before opening a multi-round ledger. Review preparation SHALL reject protected operator roots and operator usernames in home paths before admitting any fixture. Recognized host-path forms SHALL be rejected unless allowlisted as synthetic in tracked test preimages or postimages.

#### Scenario: Insufficient packet headroom
- **WHEN** the actual packet plan and remaining rounds exceed the signed remaining allowance
- **THEN** preflight reports required and available headroom without raising a cap or reserving spend

#### Scenario: Windows fixture in a multi-packet export
- **WHEN** tracked test preimages or postimages contain recognized synthetic workspace, sibling, or example home paths
- **THEN** verified fixture text remains reviewable

#### Scenario: Real operator data or fixture outside tracked tests
- **WHEN** an export contains a protected operator root such as a private temp directory, a home path naming the operator, a non-synthetic user home, or a recognized host-path form outside tracked test preimages and postimages
- **THEN** preparation rejects the export before exposure

#### Scenario: Portable documentation and public names
- **WHEN** an export contains generic POSIX documentation paths or a public display name that matches the operator's username outside a home path
- **THEN** preparation leaves that text reviewable

### Requirement: Closeout and evidence preflight

Authorized promotion SHALL verify or inject identity-only metadata for new current specs before metadata validation. Gate capture SHALL reject invalid repository path selectors before writes or execution.

#### Scenario: Promote a new capability and capture gates
- **WHEN** an authorized closeout creates a new current spec and runs capture with valid relative selectors
- **THEN** the spec has schema version 1 identity metadata with the capability derived from its path and tracked evidence uses repository-relative paths

#### Scenario: Reject nonportable custody inputs
- **WHEN** a repository path selector is absolute, drive-relative, escaping or traverses an unsafe link
- **THEN** capture fails with an actionable diagnostic before producing evidence

#### Scenario: Preserve private custody destinations
- **WHEN** an otherwise valid gate request supplies a separate explicit private custody location
- **THEN** capture accepts that location subject to its existing schema and custody checks and omits the host path from tracked evidence

### Requirement: Portable scanner and static reviewer configuration

Security verification SHALL resolve an explicitly trusted Hermes source across native platforms and compare baseline and candidate with equivalent inputs. Direct-CLI setup SHALL support pinned Windows Claude host OAuth and qualified static-only AgY transport.

#### Scenario: Verify successful offline configuration
- **WHEN** Windows Claude host OAuth omits explicit authentication and an independently qualified AgY static route is configured
- **THEN** the helpers use their pinned settings and AgY receives the read-only, command-denying `--settings` path in argv with `stream-json` input and output
- **AND** AgY receives the approved prompt only through stdin, never in argv, without gaining broader permissions

#### Scenario: Refuse unsafe or unqualified reviewer configuration
- **WHEN** an explicit Claude native home fails private-path verification, or an AgY static route lacks independent qualification or requests broader lifecycle or tool capability
- **THEN** the helper rejects that configuration before launch

#### Scenario: Refuse oversized literal AgY argv
- **WHEN** the executable and arguments, measured with platform quoting or byte accounting and excluding stdin, exceed the qualified platform command-line bound
- **THEN** offline preparation reports the limit and stops before spawn

#### Scenario: Compare equivalent scans
- **WHEN** Windows, macOS or Linux verification receives a trusted Hermes source and equivalent baseline and candidate scan settings
- **THEN** it reports candidate additions and treats missing source or new findings as a failed gate

### Requirement: Read-only local candidate self-gate

The repository SHALL provide a read-only local gate before paid candidate review or pull request creation. The gate SHALL check package limits, shared scripts, script references, version pins, export host paths, OpenSpec, and the distribution build. With a trusted Hermes source configured, it SHALL require zero added findings against the selected Git base.

#### Scenario: Check a valid candidate

- **WHEN** a Driver runs the gate against a valid local candidate
- **THEN** the command exits successfully, reports check statuses and elapsed time, and removes its scratch build output without modifying the working tree or index

#### Scenario: Report mechanical regressions and approaching limits

- **WHEN** a candidate exceeds a package cap, has a divergent shared script, references a missing packaged script, has a stale version pin, leaks a host path, or fails validation, build, or configured scanner parity
- **THEN** the command exits unsuccessfully and identifies the failing check
- **AND** approaching a size cap produces a warning while the candidate remains within the limit

#### Scenario: Run without a trusted Hermes scanner

- **WHEN** the gate runs without a configured trusted Hermes source
- **THEN** it reports the parity check as skipped and evaluates the remaining checks

### Requirement: Static documentation and workflow contract preflight

The local candidate gate SHALL check the operations version pins in the workflow guide, the literal package version assertions in the documentation test, and the static review and delivery contracts. It SHALL compare the wiki CLI package manifest's version with the canonical wiki delivery sync skill's frontmatter version.

#### Scenario: Detect a stale or broken contract locally

- **WHEN** an operations version pin diverges from its canonical version or a checked documentation or skill contract changes
- **THEN** the gate identifies the affected file and fails before review or publication
- **AND** the static checks read source without running candidate test code or writing to the worktree

#### Scenario: Detect wiki CLI package version drift

- **WHEN** the manifest version differs from the canonical wiki delivery sync skill's version
- **THEN** the version check fails and reports the manifest path and the expected version

### Requirement: Static filesystem sink candidate check

The local gate SHALL statically inspect changed top-level `scripts/*.mjs` and packaged `skills/**/scripts/**/*.mjs` files across committed, staged, unstaged and untracked changes without executing candidate code. It SHALL report sink locations by file and line with safer I/O guidance.

#### Scenario: Determine added lines

- **WHEN** a finding depends on added lines
- **THEN** use the candidate diff against the base for tracked files and treat every untracked line as added

#### Scenario: A candidate introduces a dynamic raw path sink

- **WHEN** a changed ordinary top-level script calls a raw Node filesystem reader, writer or opener with a dynamic first argument, including inside a template interpolation
- **THEN** the gate fails the script sink check across the file and identifies a guarded I/O alternative

#### Scenario: Existing named helpers receive limited inspection

- **WHEN** a named exempt top-level helper already exists at the base
- **THEN** retain blocking checks for raw callback-parameter reads throughout the file and other dynamic sinks where the call through its path argument touches added lines, preserving the exact literal-path release manifest helper exception

#### Scenario: A packaged call spans an edit

- **WHEN** a packaged dynamic-path `open`, `openSync` or `writeFile` call outside the guarded exception has a token touching an added line anywhere through its closing parenthesis
- **THEN** fail even for a multiline argument or closing-token edit, while ignoring unchanged calls and comment-only edits outside the tokens

#### Scenario: A packaged callback wraps a path

- **WHEN** a packaged `readFile`, `readFileSync`, `writeFileSync` or `createReadStream` call uses a simple callback parameter as its first argument and an added line touches the call through that parameter
- **THEN** issue a warning only and recommend the package's validated path or file helper

#### Scenario: A candidate uses literal or guarded I/O

- **WHEN** a script uses guarded I/O helpers, a simple string literal or a numeric file descriptor
- **THEN** report no sink violation for that call

#### Scenario: A packaged opener requests guarded read-only access

- **WHEN** a packaged dynamic-path `openSync` uses trusted unshadowed `constants` imported directly from `node:fs` with `O_RDONLY | O_NOFOLLOW` and only optional `O_DIRECTORY` or `O_NONBLOCK` flags
- **THEN** allow the call, including recognized parenthesized zero fallbacks for flags other than `O_RDONLY`
- **AND** keep blocking added dynamic calls with missing guards, writable or unknown flags, spread paths or extra arguments

#### Scenario: Call-like text appears inside a literal

- **WHEN** a nested template text segment or a regular expression after logical AND, logical OR or a case label contains text shaped like a sink call
- **THEN** ignore that text while continuing to inspect executable interpolations

#### Scenario: A changed script exceeds the inspection limit

- **WHEN** a changed script exceeds the bounded read limit
- **THEN** report the script path and byte limit as a failure for top-level scripts and a warning only for packaged scripts

#### Scenario: A changed script fails inspection for a reason other than size

- **WHEN** guarded reading fails because the changed path is unsafe, non-regular, unreadable or changed during the read
- **THEN** report the path and inspection failure without a byte-limit diagnostic, failing top-level inspection and warning only for packaged scripts

### Requirement: Calibrated test inventory

The local candidate gate SHALL compare top-level `tests/*.test.mjs` names with both win32 and darwin tables in `scripts/shard-weights.json` without executing tests.

#### Scenario: Inventory drift
- **WHEN** a suite is missing from either table or a table retains a removed suite
- **THEN** fail with per-platform uncalibrated and stale names in JSON and advise importing a helper from a calibrated suite or updating calibration

#### Scenario: Imported helper
- **WHEN** both inventories match and a helper without the test suffix is added
- **THEN** the inventory check passes

### Requirement: Root contributor instruction byte budget

The local candidate gate SHALL measure the regular repository root `AGENTS.md` in UTF-8 bytes under `byte_caps`. It SHALL warn from 30,720 through 32,768 bytes inclusive and fail above 32,768 bytes. It SHALL leave other byte checks in effect when the root file is absent.

#### Scenario: Minimal fixture omits root instructions

- **WHEN** a valid byte-cap fixture has no root `AGENTS.md`
- **THEN** the check emits no root diagnostic and continues checking the remaining files

#### Scenario: Root instructions are a non-regular entry

- **WHEN** root `AGENTS.md` exists as a symlink, directory or other non-regular entry
- **THEN** `byte_caps` SHALL fail with `AGENTS.md: expected a regular repository file` without following links

#### Scenario: Root below the warning threshold

- **WHEN** root instructions occupy fewer than 30,720 UTF-8 bytes, including exactly 30,719 bytes
- **THEN** the gate produces no warning or failure for this file

#### Scenario: Both warning boundaries remain valid

- **WHEN** an otherwise valid candidate has a root file of 30,720 or 32,768 UTF-8 bytes
- **THEN** the gate succeeds and includes one `byte_caps` warning for this file in `headroomAlerts`
- **AND** the message is `AGENTS.md: <size> bytes (headroom warning at 30720)` with the actual byte count

#### Scenario: Multibyte content exceeds the ceiling

- **WHEN** the root file occupies 32,769 UTF-8 bytes despite containing fewer than 32,768 JavaScript code units
- **THEN** the candidate fails `byte_caps` with `AGENTS.md: 32769/32768 bytes`
- **AND** no headroom warning is emitted for this file

### Requirement: Durable operator recovery decisions
Live delivery, offline replay and Supervisor resume SHALL use one validated decision procedure for planning, implementation and review. Before requesting a decision, expose matching human and JSON views of the stop, binding limits, consumed, held and remaining capacity including time and spend, proposed increments, resulting totals, other blockers and next permitted action.

#### Scenario: Exhausted history
- **WHEN** three corrections and four planning rounds are consumed and a separately integrated and independently verified recovery policy permits two more of each
- **THEN** refuse by default and show proposed ceilings five and six. Apply only after a valid grant, retaining the original identity and usage.
- **AND** deny self-application, unknown, competing or overlapping authority and any attempt to infer additional time, spend, disclosure, Git or publication rights

#### Scenario: Recovery trust inputs
- **WHEN** verifying a recovery decision
- **THEN** reuse the execution extension’s independently operator-pinned public key and require a separately supplied operator-signed revocation snapshot. Reject missing, stale or invalid evidence and revoked decisions.
- **AND** replay only the pinned historical observation offline. Refresh trust inputs for live admission, use and resume.

#### Scenario: Single use across restarts
- **WHEN** concurrent Drivers, a retry or a rotated session present the same decision
- **THEN** atomically bind one consumption to the exact change, phase, reviewed inputs, policy, evidence history, assessment, actions, counts and expiry. Replay the durable outcome without adding capacity twice.
- **AND** stop on missing, forged, revoked, expired, stale or conflicting authority, uncertain custody or exhausted unrelated budgets. Require fresh evidence and a new decision for further increases.

#### Scenario: Publication hold
- **WHEN** any deferred ID lacks independent resolution on the applicable exact inputs, including after a restart or grant expiry
- **THEN** show it open and deny publication and finish. Verified closure removes only this hold and grants no publication authority.

### Requirement: Uniform limits for packaged skill entries

Candidate preflight SHALL measure every complete packaged SKILL.md in UTF-8 bytes, including frontmatter. It SHALL use the same byte and line ceilings for all skills and allow reductions without a limit change. It SHALL report the path, measured size, ceiling and unit for size diagnostics.

#### Scenario: Default warning and failure boundaries

- **WHEN** any skill, including `openspec-delivery`, measures 20,399, 20,400, 24,000 or 24,001 bytes
- **THEN** the byte check passes silently at 20,399, emits a packages warning in headroomAlerts at 20,400 and 24,000, and fails at 24,001

#### Scenario: A reduction leaves unused space

- **WHEN** a skill shrinks below its warning threshold
- **THEN** the byte check passes silently and leaves the shared ceiling unchanged

#### Scenario: Reviewer character counts are informational

- **WHEN** preflight measures the reviewer entry or its Herdr adapter section
- **THEN** character counts SHALL never trigger warnings or failures. Missing required Herdr anchors SHALL fail validation.

#### Scenario: Reviewer entry has no character quota

- **WHEN** an otherwise valid `autonomous-implementation-review/SKILL.md` has 7,000 ASCII characters across 200 physical lines
- **THEN** the entry passes silently in source and distribution. The common 24,000-byte and 500-physical-line ceilings and Claude's 200-character description limit still apply. A 501-line entry of the same byte length fails.
