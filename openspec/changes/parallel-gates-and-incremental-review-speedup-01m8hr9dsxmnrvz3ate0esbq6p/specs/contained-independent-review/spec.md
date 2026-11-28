## MODIFIED Requirements

### Requirement: Strict offline review receipt replay

The reviewer SHALL publish independently verifiable evidence for the approved request and native output. Offline `--verify` SHALL require a unique framed receipt per assigned packet and verify the bound identity, contents and disposition under the plan parent's proof policy.

#### Scenario: Verify a complete receipt
- **WHEN** a settled fresh session ends with exactly one five-line receipt block between its `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT` marker lines, with valid schema and a consistent verdict and findings
- **THEN** offline replay permits ordinary prose ahead of the block and verifies the exact candidate SHA or complete raw planning identity, assigned packet paths and digests, session, coverage claim, and finding paths against the independently retained expectation and sealed evidence
- **AND** only paired supported structured Read events reconstructing every assigned file byte substantiate whole-file coverage. A receipt alone satisfies an accepting gate only where a verified integrated parent explicitly selected receipt-only proof and the review has no unresolved findings or waivers.

#### Scenario: Reject adverse output
- **WHEN** a frame is absent, repeated, malformed, truncated, ambiguous or stale, its end marker is followed by text, or the frame contains an unassigned path or inconsistent verdict or findings
- **THEN** offline replay refuses acceptance without network or profile access. It also rejects changed packet bytes, unverified settlement, dirty postflight, missing packets and unsupported coverage claims.

### Requirement: Actionable private native-output diagnostics

Direct-CLI review SHALL retain a fixed-enum, secret-free reason whenever native sanitization fails and SHALL provide clear strict framing instructions.

#### Scenario: Diagnose an incompatible CLI or invalid receipt
- **WHEN** startup inventory, host path redaction, read coverage or stream schema verification rejects native output
- **THEN** the sealed launch and diagnostic log identify the reason class without copying raw output, credentials, unvalidated labels or private paths
- **AND** the framed-only prompt permits benign prose before `BEGIN_REVIEW_RECEIPT` and requires exactly one five-line receipt ending on its final logical line. The verifier rejects malformed framing, and text following `END_REVIEW_RECEIPT`.

### Requirement: Bounded inter-packet pacing and private diagnostics

Paid review SHALL retain a durable budget reservation before launch, bounded concurrency selected from a qualified host configuration, optional `interPacketDelayMs`, and private sanitized diagnostics.

#### Scenario: Multi-packet pacing
- **WHEN** concurrency is omitted or set to 1
- **THEN** run serially and apply pacing before the next eligible start after settlement. A single packet needs no delay.

#### Scenario: Pinned concurrent execution
- **WHEN** an authorized review has multiple packets
- **THEN** pace starts within the held deadline and reservations, enforce the concurrency limit, and bind each result to its packet regardless of completion order
- **AND** failure or cancellation stops new launches, settles siblings, suppresses sensitive diagnostics in exported evidence and cannot produce a partial accepted review. A separately admitted exact packet retry may reuse valid packet evidence as specified below.

#### Scenario: Invalid configuration or unproved isolation
- **WHEN** launch settings exceed the permitted range or packet isolation cannot be proved
- **THEN** refuse the unproved configuration. Independently admissible serial runs use their own matching settings.

#### Scenario: Classified upstream refusal
- **WHEN** the CLI exposes rate-limit, overload or authentication refusal
- **THEN** retain the bounded failure class, without exporting raw headers, bodies or credentials.

## ADDED Requirements

### Requirement: Exact packet receipt retry
The reviewer SHALL permit an independently admitted retry of a packet that failed only receipt framing while retaining valid packet evidence from the same review, without accepting an incomplete review.

#### Scenario: Retry a framing failure
- **WHEN** every retained packet has valid sealed evidence, the failed packet is classified only as receipt-invalid, and all original processes have settled
- **THEN** a fresh isolated session may retry that packet under a new reservation bound to the same export SHA-256, head, configuration SHA-256, packet assignment and original review identity
- **AND** offline replay verifies every original and replacement packet, complete zero-waiver coverage, integrity and settlement before acceptance

#### Scenario: Refuse unsafe reuse
- **WHEN** identity, scope, configuration, packet bytes, settlement or failure classification differs or is uncertain, or another finding remains unresolved
- **THEN** reject partial reuse and require the full independently admitted review route

### Requirement: Local fix-cycle delta review
The reviewer SHALL admit a targeted local fix review only over a verified reviewed parent and a complete bounded fix packet with exact lineage and no waived findings.

#### Scenario: Eligible local correction
- **WHEN** a direct child changes at most three files to address one or two low-severity findings from the retained independent parent review, and the complete declaration, impacted postimages and fix fit one packet
- **THEN** a fresh independent review covers the exact child against its parent and offline replay verifies the parent review, disposition, complete coverage and zero unresolved findings or waivers
- **AND** exact-child gates remain required and the original parent review identity is retained

#### Scenario: Ineligible correction
- **WHEN** the lineage, severity, scope, completeness or proof cannot be established, or the fix introduces an uncovered change
- **THEN** reject the delta route and require a full independently admitted review of the exact child

### Requirement: Qualified review concurrency
The reviewer SHALL support higher concurrency only when the pinned host, rate limits, containment and spend reservations are separately qualified for the chosen value.

#### Scenario: Select concurrency
- **WHEN** a configuration selects a value from three through five
- **THEN** admit it only with matching exact host qualification, bounded reservations and process isolation, and otherwise fail closed or use an independently admitted qualified lower setting
