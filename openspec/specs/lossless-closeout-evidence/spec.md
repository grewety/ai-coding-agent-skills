---
metadata_version: 1
artifact: spec
capability: lossless-closeout-evidence
---
# lossless-closeout-evidence Specification

## Purpose

Define portable, lossless evidence retention for OpenSpec delivery closeout so
reviewers can verify factual completion claims without rewriting original output.

## Requirements

### Requirement: Lossless evidence representation
The delivery procedure SHALL preserve original captured evidence bytes unchanged
when they can be retained safely, and SHALL use a versioned representation when
repository rules prevent unchanged retention. The representation SHALL identify
its encoding, stored-artifact SHA-256, decoded-original SHA-256, and provenance.

#### Scenario: UTF-8 output with trailing whitespace and CRLF
- **WHEN** a captured gate output is valid UTF-8 and cannot be committed as raw text
- **THEN** the retained representation round-trips to exactly the captured bytes,
  including trailing whitespace and original line endings
- **AND** verification reports matching stored-artifact and decoded-original hashes

#### Scenario: Non-UTF-8 output
- **WHEN** captured evidence contains bytes that are not valid UTF-8
- **THEN** the procedure uses an explicitly byte-safe encoding or refuses retention
  without decoding or newline normalization
- **AND** it does not label a transformed text value as the original bytes

#### Scenario: Corrupt retained representation
- **WHEN** a retained wrapper or its decoded content does not match its declared hash
- **THEN** integrity verification fails
- **AND** the evidence cannot support a completion claim

### Requirement: Actual gate evidence retention
The delivery procedure SHALL retain the actual command, revision, environment
scope, exit status, and unmodified output for every named gate it claims. Failed
gates and rejected reviews SHALL remain byte-identical records bound to their
original candidate and SHALL be supplemented, not rewritten, by later outcomes.

#### Scenario: Named gate fails
- **WHEN** a required gate exits nonzero
- **THEN** its real output and exit status are retained as failed evidence
- **AND** a later successful successor gate does not alter or relabel that failure

#### Scenario: Bootstrap is incomplete
- **WHEN** documented workspace bootstrap is incomplete before validation
- **THEN** bootstrap output is recorded separately from acceptance evidence
- **AND** the procedure completes only authorized bootstrap and reruns the named validation

### Requirement: Readback provenance and completeness
The delivery procedure SHALL distinguish original captured responses, historical
extracts, and fresh corroborating responses. Any retained API/check/thread
readback SHALL identify source command, observation time, revision, scope, and
pagination or completeness state.

#### Scenario: PR check conclusion claim
- **WHEN** closure prose claims that required checks passed for a reviewed PR head
- **THEN** retained readbacks identify that exact head, relevant check identities,
  conclusions, and completion times
- **AND** historical corroboration verifies the applicable completion times precede merge

#### Scenario: Original-response observation after merge
- **WHEN** a complete original PR-check response was observed at or after merge
- **THEN** it does not establish earlier check conclusions and factual support is blocked

#### Scenario: Historical extract has later extraction time
- **WHEN** a historical extract is produced after merge from an original response
  captured before merge
- **THEN** it retains distinct strict UTC source-capture and extraction times
- **AND** only the source-capture time is compared with merge for historical support
- **AND** missing source-capture time blocks factual support rather than treating the
  extract time or filesystem metadata as the original observation

#### Scenario: Partial or current-only query
- **WHEN** a readback is truncated, partially paginated, or obtained after merge
- **THEN** the retained evidence labels its limitation and does not establish
  historical thread absence or earlier check conclusions

#### Scenario: Original response is unavailable
- **WHEN** the original response cannot be recovered
- **THEN** the procedure records missing evidence or narrows or blocks the claim

- **AND** it does not reconstruct an original response from a narrative summary

#### Scenario: Fail-closed claim eligibility
- **WHEN** a completion claim has failed, redacted, non-publishable, incoherent,
  invalid-timestamp, missing, or post-merge evidence
- **THEN** verification blocks the claim rather than reporting it supported
- **AND** a supported claim uses a verified representation with coherent provenance
  and labels, a successful exit status, strict UTC instants, applicable pre-merge
  observation and completion times, and a decoded structured payload proving the
  expected PR head, applicable check identities, and successful conclusions

### Requirement: Factual closure review and successor evidence
Closure SHALL require factual review unless policy admits verified schema-2 deterministic proof. Every factual closure review, including elective review, SHALL be fresh and independent at the exact closure SHA after gates and before publication. Its session, packet and JSON SHALL each be distinct from those of implementation review. The closure record SHALL identify the proof used and retain review identity and correction history across successors.

#### Scenario: Record-only closure review
- **WHEN** a closure contains only the approved archive relocation and its verified receipt and permitted evidence
- **THEN** the Driver records the applicable deterministic proof or fresh independent factual review at that SHA

#### Scenario: Archive-only closure without deterministic proof
- **WHEN** the closure is archive-only and deterministic provenance is unavailable, including when a waiver prevents zero-waiver proof
- **THEN** the Driver obtains fresh independent factual review at the exact closure SHA after closure gates and before publication
- **AND** the review verifies receipt facts, evidence lineage, gates and the complete archive change

#### Scenario: Elective factual review reuses implementation review evidence
- **WHEN** deterministic proof is available and an elective factual closure review reuses the implementation review session, packet or JSON
- **THEN** the delivery procedure rejects the submitted factual review

#### Scenario: Closure correction successor
- **WHEN** a closure finding requires a correction
- **THEN** the prior review and its disposition remain retained
- **AND** the successor receives applicable real gates and independent review at its exact SHA
- **AND** the correction does not reset the existing correction budget

### Requirement: Bounded authority and confidentiality
Evidence retention SHALL not add a scheduler, gate runner, API polling loop, or
publication authority. It SHALL retain confidentiality decisions honestly and
shall not claim a redacted artifact is a byte-identical original.

#### Scenario: Operator-reported check completion
- **WHEN** an operator reports that protected checks have completed
- **THEN** the procedure reads the same PR head and conclusions once
- **AND** it does not use unattended polling or treat the notification as merge authority

#### Scenario: Sensitive captured material
- **WHEN** captured output contains data that repository confidentiality policy
  forbids publishing
- **THEN** the procedure blocks publication or records an authorized transformation
  and its limitation
- **AND** it does not expose the sensitive original or claim byte-identical retention

### Requirement: Runnable lossless evidence commands

The delivery package SHALL expose runnable commands to capture actual command outcomes, seal and verify the existing lossless representations, and produce structured results. Commands SHALL preserve evidence boundaries and SHALL NOT infer authorization from execution instructions.

#### Scenario: Capture successful or failed command
- **WHEN** an already authorized command is captured in a named checkout
- **THEN** the command record preserves its argument vector, stdout, stderr, exit status and observation time with byte-faithful hashes and source revision when applicable
- **AND** a nonzero exit remains observable and cannot become passing gate evidence

#### Scenario: Verify a sealed representation
- **WHEN** a caller verifies retained evidence offline
- **THEN** verification reports its exact identity and rejects modified, truncated, misplaced or incomplete evidence
- **AND** sensitive payloads remain subject to the original retention and export restrictions

### Requirement: Runnable closeout readback assertions

The delivery package SHALL expose structured checks for retained pull request, applicable checks, check-runs, review-thread and closure readbacks. Assertions SHALL reuse the existing claim eligibility rules and leave network queries and remote writes to their separately authorized caller.

#### Scenario: Complete matching head and review
- **WHEN** the retained readbacks bind the expected pull request and exact head to successful applicable checks and resolved review threads
- **THEN** the command reports the supported assertions, their source evidence references and any remaining closure predicates

#### Scenario: Incomplete or stale readback
- **WHEN** readback is missing, partial, tied to a different head, contains unresolved threads or cannot support a claimed historical fact
- **THEN** the command emits the failing predicate and rejects the unsupported claim
- **AND** it performs no automatic remote write, repair or publication

### Requirement: Explicit direct-edit closure custody
Closure evidence SHALL support an explicitly authorized direct-edit disposition that verifies exact candidate and integrated merge identity, independent review report and status hashes, and integrated gate hashes without manufacturing protected-finish checkpoints.

#### Scenario: Verified direct-edit custody
- **WHEN** the operator explicitly authorized that disposition and all exact candidate, merge, review, gate and ancestry evidence verifies
- **THEN** the archive receipt records the actual route and evidence and remains replayable independently.

#### Scenario: Missing custody or authority
- **WHEN** authorization, required hashes, identity, ancestry, zero-waiver coverage or evidence is missing, inconsistent or unverifiable
- **THEN** closure is rejected and no protected-finish checkpoint is inferred.

### Requirement: Settle all observed PR checks
PR watch SHALL offer a bounded settle-all mode that waits for every required in-flight check before reporting a consolidated result for the exact head.

#### Scenario: Failure while other checks run
- **WHEN** one required check fails while another is still pending
- **THEN** watch continues until all required checks reach terminal states or the deadline expires, and reports their combined outcomes including verify, Aikido: check code and Aikido: Deep Review when required.

#### Scenario: Uncertain or changed PR
- **WHEN** the head changes, a required check is absent or unknown, or the deadline expires
- **THEN** watch reports the relevant blocked or timeout state without claiming success or authorizing a retry or merge.

### Requirement: Direct-edit closeout custody is sealable and replayable
The system SHALL provide deterministic sealing and independent replay of schema 2 direct-edit authority, custody, closure and receipt from retained evidence, without requiring exclusive worker checkpoints or bootstrap waivers.

#### Scenario: Verified direct-edit closeout
- **WHEN** retained authority, a detached stream-verified Direct-CLI review with `deliveryAccepted: false` and `zeroWaiver: true`, exact-SHA gates and verified PR merge and integrated-main readbacks establish the complete custody chain
- **THEN** finish readiness and receipt replay accept the schema 2 chain while preserving its exact identities and evidence hashes

#### Scenario: Missing or mismatched custody
- **WHEN** any required candidate, gate, review, merge, integrated revision or evidence binding is absent, altered, unverified or inconsistent
- **THEN** sealing or replay fails closed and does not substitute a bootstrap disposition

#### Scenario: Task completion and reviewed PR fix
- **WHEN** a reviewed parent has a verified checkbox-only acceptance child and, if present, independently reviewed PR-fix delta commits before merge
- **THEN** custody replay verifies each applicable edge and its gates and review provenance through the merged head

#### Scenario: Invalid lineage
- **WHEN** an acceptance child changes more than authorized task checkboxes or a PR fix lacks valid exact-head lineage or review
- **THEN** closeout is rejected

### Requirement: Self-hosted candidate tooling is verified outside the worktree
When the candidate changes delivery or reviewer tooling, the operator workflow SHALL use a verified clean detached candidate snapshot for those scripts and preserve the separate reviewer workspace.

#### Scenario: Candidate changes its own tooling
- **WHEN** self-hosted candidate scripts are needed before merge
- **THEN** the workflow verifies and runs the exact candidate snapshot outside the working checkout and defers installed-profile updates until separately authorized after merge

### Requirement: Deterministic record-only closure evidence
The system SHALL admit zero-cost closure proof only when complete tree comparison, byte-identical relocated planning inputs, receipt lineage and exact closure gates verify an archive-only change and the required zero-waiver review evidence is present.

#### Scenario: Verified relocation
- **WHEN** a schema-2 closure contains only the approved dated archive relocation and verified receipt with permitted evidence, and exact closure gates and zero-waiver review provenance verify
- **THEN** deterministic verification may satisfy the closure review gate under the adopting policy

#### Scenario: Other changes
- **WHEN** a closure candidate includes a non-archive change
- **THEN** the record-only route is refused and the change follows ordinary independent code review

### Requirement: Path-free gate commands
Gate capture SHALL reject command arrays containing private absolute host paths before capture and retain the actual command, outcome and exact revision for admitted gates.

#### Scenario: Repository gates
- **WHEN** the four approved repository-relative gate commands are captured
- **THEN** their evidence is usable without private machine paths.

#### Scenario: Private scanner path
- **WHEN** a scanner requires a private absolute rules path
- **THEN** it runs separately as a retained sidecar comparison rather than in the gate command array.

### Requirement: Operator-waived closure receipt custody
The guard SHALL recognize `operator-waived-closure-receipt` as a distinct receipt kind with a verified operator decision, exact implementation and integration provenance, applicable gates and mandatory inline `deferredItems` provenance. Each item SHALL identify the originating review or thread, original severity, affected path and location, disposition and rationale, and the accountable follow-up for deferred work.

#### Scenario: Authorized waived receipt
- **WHEN** retained authority and evidence match the change, exact head, waived obligation and recorded deferred items
- **THEN** the receipt verifies with the waiver visible and all unwaived review, gate and archive checks enforced

#### Scenario: Incomplete or mismatched provenance
- **WHEN** the deferred-item inventory is missing, empty, ambiguous or mismatched, or the waiver is stale or scoped to another change
- **THEN** the guard refuses the receipt
- **AND** waived evidence cannot satisfy deterministic zero-waiver proof

#### Scenario: Earlier receipt replay
- **WHEN** an earlier receipt is replayed under its original policy and schema
- **THEN** replay retains its existing interpretation and archived bytes

### Requirement: Separate store receipts
External receipts SHALL preserve the code and store identities, reviewed head, approved digest, archive SHA and exact gate evidence.

#### Scenario: Reject invalid custody
- **WHEN** the committed receipt differs from retained bytes or names another store
- **THEN** replay fails closed

### Requirement: Portable foreign contribution receipt

The external-upstream receipt SHALL bind the ordered contributed checkpoints, contributor gates and independent reviews, issue identity, canonical PR, strategy, integration range, verified target, integrated gate evidence and complete store identity including archive SHA and approved digest. Offline replay SHALL reconstruct the bindings from retained evidence, independently pinned digests and local Git objects without network access or machine-local paths.

#### Scenario: Replay from different roots
- **WHEN** a verifier relocates both repositories and the portable evidence bundle with their trusted pins and disables network access
- **THEN** replay verifies the exact committed receipt bytes and the original and renewed submissions without querying a remote

#### Scenario: Reject substituted evidence
- **WHEN** a review or gate is missing, a predecessor is dropped, an issue or PR changes, a nested local path appears, or the plan, archive, receipt or evidence bytes differ from their pins
- **THEN** replay fails even if the altered JSON has a recomputed self-digest

#### Scenario: Retain earlier receipts
- **WHEN** a historical operator receipt omits integration mode
- **THEN** replay uses its original schema, issue and ancestry checks
