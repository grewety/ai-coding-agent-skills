## MODIFIED Requirements

### Requirement: Strict offline review receipt replay

The reviewer SHALL publish independently verifiable evidence for the approved request and native output. Offline `--verify` SHALL require a unique framed receipt per assigned packet and verify the bound identity, contents and disposition under the plan parent's proof policy.

#### Scenario: Verify a complete receipt
- **WHEN** a settled fresh session ends with exactly one five-line receipt block between its `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT` marker lines, with valid schema and a consistent verdict and findings
- **THEN** offline replay permits ordinary prose ahead of the block and verifies the exact candidate SHA or complete raw planning identity, assigned packet paths and digests, session, coverage claim, and finding paths against the independently retained expectation and sealed evidence
- **AND** only paired supported structured Read events reconstructing every assigned file byte substantiate whole-file coverage. A receipt alone satisfies an accepting gate only where a verified integrated parent explicitly selected receipt-only proof and the review has no unresolved findings or waivers.

#### Scenario: Reject adverse output
- **WHEN** a frame is absent, repeated, malformed, truncated, ambiguous or stale, its end marker is followed by text, a line outside the block begins with `Verdict:` after trimming leading whitespace, or the frame contains an unassigned path or inconsistent verdict or findings
- **THEN** offline replay refuses acceptance without network or profile access. It also rejects changed packet bytes, unverified settlement, dirty postflight, missing packets and unsupported coverage claims.

### Requirement: Actionable private native-output diagnostics

Direct-CLI review SHALL retain a fixed-enum, secret-free reason whenever native sanitization fails and SHALL provide clear strict framing instructions.

#### Scenario: Diagnose an incompatible CLI or invalid receipt
- **WHEN** startup inventory, host path redaction, read coverage or stream schema verification rejects native output
- **THEN** the sealed launch and diagnostic log identify the reason class without copying raw output, credentials, unvalidated labels or private paths
- **AND** the framed-only prompt permits benign prose before `BEGIN_REVIEW_RECEIPT` and requires exactly one five-line receipt ending on its final logical line. The verifier rejects malformed framing, verdict lines outside the receipt, and text following `END_REVIEW_RECEIPT`.
