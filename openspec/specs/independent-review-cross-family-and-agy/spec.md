---
metadata_version: 1
artifact: spec
capability: independent-review-cross-family-and-agy
---
# independent-review-cross-family-and-agy Specification

## Purpose

Define cross-family second-opinion selection, prompt-integrity binding, and qualified static-only Antigravity CLI (`agy`) delta review requirements split out of `contained-independent-review` to preserve spec-file headroom.

## Requirements

### Requirement: Static-only AgY delta review

Qualified static AgY delta review SHALL block command tools, enforce read-only containment and settle the original process. It SHALL use explicit tool-denied `--settings` and stream-json input and output. Prompt bytes SHALL travel only over stdin under independent packet and spend limits. Qualify every AgY stage using its approved base prompt digest and, for Stage 2, the approved derivation template.

#### Scenario: Command attempt
- **WHEN** a static-only reviewer attempts a shell probe or test
- **THEN** block before execution

#### Scenario: Unproved denial
- **WHEN** the client or effective settings cannot prove denial
- **THEN** withhold the route

#### Scenario: Qualify AgY in either position
- **WHEN** `--prepare --static-agy` selects a primary or second AgY reviewer
- **THEN** check each AgY runtime's denial and settings proof and pin each packet's base `promptSha256`
- **AND** for AgY Stage 2 pin `secondOpinionTemplate` with its exact delimiter and `jsonBytes` serializer before primary findings exist

#### Scenario: Derive the second prompt
- **WHEN** the verified primary receipt and ordered findings become available
- **THEN** verify the base digest and append only the approved delimiter and `jsonBytes({ primaryReceiptSha256, findings })` to the base packet content
- **AND** verify the derived digest against the outgoing user content and enforce complete input limits before launch, then reproduce the digest during replay

#### Scenario: Unapproved second input
- **WHEN** the base, template, primary receipt digest, findings or outgoing bytes differ from the approved derivation or the complete input exceeds its limits
- **THEN** withhold Stage 2 and preserve the primary evidence

#### Scenario: Fresh static conversation
- **WHEN** qualifying or launching a static AgY review with isolated or native-home authentication
- **THEN** require `--continue=false`, `--conversation=`, `--input-format stream-json`, `--output-format stream-json` and the configured `--effort` value when present
- **AND** apply the command-line bound to the executable and fixed arguments alone and independently verify the approved base or derived final digest before sending stdin

#### Scenario: Static audit and packet arguments
- **WHEN** constructing AgY arguments
- **THEN** include `--mode plan` only in `staticAgyArgv` for static-only audits and omit it from both packet launch versions
- **AND** preserve the AgY capability probe and historical capability digests

#### Scenario: Large approved packet
- **WHEN** a qualified prompt exceeds 131,072 UTF-8 bytes within the approved input budget
- **THEN** send one newline-terminated user event with the full prompt in `message.content` without placing prompt or findings in argv
- **AND** reconstruct the response from ordered `agent_response` text deltas in `step_update` events and verify it against the terminal result

#### Scenario: Historical AgY replay
- **WHEN** offline verification reads a sealed version 1 AgY packet launch
- **THEN** reconstruct its fingerprint without `--mode plan`, including both conversation flags only for native-home authentication
- **AND** reject a version or fingerprint mismatch without trying another argument list

#### Scenario: Invalid stream
- **WHEN** the response is truncated, contains forbidden tool activity or disagrees with the terminal result
- **THEN** reject the evidence without retrying through a command-line prompt

### Requirement: Independent second-opinion admission

Direct-CLI candidate review SHALL accept an optional pinned `secondOpinionReviewer` only when both reviewers are qualified read-only direct adapters and the verified implementer, primary and second reviewer have pairwise distinct model families. The eligible clients are `claude`, `codex`, `agy`, `grok`, `opencode` and `kilo`.

#### Scenario: Distinct families behind routed clients
- **WHEN** an OpenAI implementer has a qualified Anthropic primary and a qualified Google second reviewer with matching runtime and host pins
- **THEN** admit both stages subject to the existing policy and spend checks

#### Scenario: Ambiguous or conflicting identity
- **WHEN** any family is missing, unrecognized or shared, including the same model family routed through different clients, or a stage lacks a qualified read-only binding
- **THEN** reject before launching either reviewer or exposing the candidate

#### Scenario: Independently approved implementer family
- **WHEN** preparing a two-stage candidate request
- **THEN** the Supervisor verifies the implementing model for the retained implementer or author session and pins the request containing its canonical top-level `implementerFamily` in `requestSha256`
- **AND** admission and offline replay verify that hash, bind the family and both ordered runtimes into `scopeSha256` and reject any mismatch or pairwise family collision

#### Scenario: Role binding and estimate
- **WHEN** either package reads a pinned host with a valid second reviewer
- **THEN** `readRoleBindings` preserves the primary role and validates the additional reviewer
- **AND** `reviewEstimate` counts two invocations per packet and rejects a budget sufficient for only one

#### Scenario: Invalid host extension
- **WHEN** the second tuple is malformed or the host also selects fallback
- **THEN** reject the role read, estimate and admission without silently discarding either selection

#### Scenario: Separate reviewer authentication
- **WHEN** a receipt-only Claude primary and Google-family AgY second reviewer each pin a private native home
- **THEN** validate each authentication binding independently, apply the common proof level, timeout and packet concurrency, and never pass primary credentials to Stage 2

#### Scenario: Claude primary with AgY second opinion
- **WHEN** a Claude primary and AgY second reviewer submit ordered `nativeQualifications` with valid stage-specific runtime, authentication, account, host and proof bindings
- **THEN** call `verifyAgyCommandDenial` against the second reviewer's exact settings and require verified denial with no command started before admission

#### Scenario: Missing or mismatched second qualification
- **WHEN** Stage 2 lacks required native or AgY denial evidence, uses the primary binding or supplies mismatched runtime or settings proof
- **THEN** reject before reservation or either launch, even when Stage 1 qualifies

#### Scenario: Unsupported mode
- **WHEN** a host with `secondOpinionReviewer` selects `approach`, `packetRetry`, `localFix`, `prFix`, `citationPrior`, `--probe` or `--probe-check`
- **THEN** reject before reservation or exposure and refuse replay of such combinations
- **AND** neither probe command performs runtime discovery or reports primary-only compatibility

#### Scenario: Existing host
- **WHEN** the host omits the second reviewer
- **THEN** retain the existing singular `nativeQualification`, single-stage receipt, replay and bounded fallback rules without requesting a second opinion

### Requirement: Two-stage packet evidence

Stage 2 SHALL receive the same sealed packet and validated Stage 1 findings as data via stdin or a private file. The merged receipt SHALL bind both ordered results, candidate, packet, client/model pins, verdicts and findings and preserve every blocker. Derive each finding key as `(packet, stage, ordinal)` using its one-based position in the stage's findings array. Keep candidate finding objects unchanged.

#### Scenario: Primary identifies a blocker
- **WHEN** Stage 1 returns a valid blocking finding and Stage 2 returns clean
- **THEN** Stage 2 has reviewed that finding alongside the exact packet and the merged result remains blocked with the Stage 1 finding intact

#### Scenario: Second reviewer adds a blocker
- **WHEN** Stage 2 reports a blocker after Stage 1 passed or repeats a blocker at the same ordinal as Stage 1
- **THEN** retain every finding under its own packet, stage and ordinal even when the content is identical, and withhold acceptance

#### Scenario: Both stages pass
- **WHEN** both reviews pass for every packet and all existing checks succeed
- **THEN** offline replay verifies both stage records and reconstructs the same passing result

#### Scenario: Incomplete or altered chain
- **WHEN** a result is absent, malformed, reordered or bound to different packet bytes, findings or runtime pins
- **THEN** refuse acceptance and never substitute a single-stage pass

#### Scenario: Reconstructed stage fingerprints
- **WHEN** offline verification reads a completed pair
- **THEN** rebuild the second prompt from the verified first receipt digest, ordered findings and sealed packet and compare both invocation fingerprints including stdin and attachment digests
- **AND** reject a modified prompt or substituted capture even if the merged verdict is unchanged

#### Scenario: Shared reservation and settlement
- **WHEN** N packets are selected for two-stage review
- **THEN** reserve 2N invocations on the same ledger before launch, count N packets and verify both ordered runtime qualifications under token accounting
- **AND** reconcile distinct stage sessions and usage without double credit, retaining the upper bound for missing telemetry and holds for unsettled processes

#### Scenario: Insufficient remaining allowance
- **WHEN** the second invocation including the first findings would exceed an admitted limit or earlier usage remains unresolved
- **THEN** withhold that invocation, retain earlier evidence and spending holds, and report an incomplete review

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

### Requirement: Ordered Direct-CLI failover admission

Review and delivery SHALL validate the same schemaVersion 4 host. A Claude host-OAuth primary MAY select a $0 AgY fallbackReviewer, a terminal Claude apiKeyFailover, or both in that order. Either option SHALL require policy.fallbackAllowed === true before admission, reservation, credential access or launch.

#### Scenario: Independent stage qualification

- **WHEN** a host selects both stages
- **THEN** require receipt-only proof, a separately pinned absolute AgY native-home, nativeQualification, verified command denial and fresh isolated sessions
- **AND** bind each stage independently in expect.json, including the paid client, model, effort, api-key auth mode, proof level, maxBudgetUsd and observed runtime version, executable and --max-budget-usd capability
- **AND** reject missing or mismatched bindings and reused sessions at admission or replay as applicable

#### Scenario: Invalid host

- **WHEN** either fallback lacks integrated adoption, a paid stage has a non-Claude client, non-OAuth primary, invalid authentication or mixed primary accounting, or either option accompanies secondOpinionReviewer
- **THEN** refuse the host before any reservation or credential access, including during delivery estimates and harness validation
- **AND** reject paid hosts in cross-critique, --probe-check and --probe without credential access or paid execution

#### Scenario: Bounded estimate

- **WHEN** N packets use a paid host with optional free fallback
- **THEN** reserve tokens for N free invocations or 2N with AgY, report total maximum invocations of 2N or 3N respectively and show estimatedFailoverUsd as the minimum of N times maxBudgetUsd, maxRunUsd and maxChangeUsd

### Requirement: Evidence for each transition

Direct-CLI SHALL evaluate only settled, quiescent, unsuccessful attempts. Paid escalation SHALL require a verified terminal quota or rate-limit failure from every preceding free attempt, bound in order to the packet and runtime. A positive exit alone SHALL NOT establish quota.

#### Scenario: Free transition

- **WHEN** Claude proves 429, 529 or verified quota exhaustion
- **THEN** allow the configured free AgY stage first
- **AND** reject model-unavailable on this edge while retaining 429, 529 and model-unavailable for the existing AgY-to-AgY pair

#### Scenario: Direct paid transition

- **WHEN** no free fallback is configured and the Claude claude-read stream matches caller session, model and normalized workspace with a rejected rate_limit_event followed by a terminal error result with is_error true
- **THEN** require no success subtype, auth failure or allowed overage and seal Claude stream-json rate_limit_result evidence with reason quota_exhausted before considering one paid attempt

#### Scenario: Paid transition after AgY

- **WHEN** Claude qualifies and the AgY agy-json init has a fresh top-level conversation_id UUID matching the terminal frame, with expected init.model and normalized init.cwd
- **THEN** require a terminal error with code 429 or RESOURCE_EXHAUSTED status, or a non-SUCCESS result with structured quota metadata, and no success anywhere
- **AND** seal AgY agy-json error_frame or result_error evidence with reason rate_limited before considering one paid attempt

#### Scenario: Disqualifying history

- **WHEN** any free stage shows 529 even before an AgY 429, model unavailability, 401 or 403, allowed overage, success, cancellation, malformed or conflicting frames, missing proof or only diagnostic text
- **THEN** never inspect the key file or launch paid review
- **AND** reject replay of fabricated, swapped or reordered evidence, nested-only or reused conversation IDs, caller IDs substituted for server IDs and mismatched model, session or workspace
