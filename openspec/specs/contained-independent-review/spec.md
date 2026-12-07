---
metadata_version: 1
artifact: spec
capability: contained-independent-review
---
# contained-independent-review Specification

## Purpose

Run independent reviews of exact, approved exports through supported installed CLI clients in disposable packet workspaces and verify the resulting evidence offline.

## Requirements

### Requirement: Exact data-only review requests

Every request SHALL be versioned, data-only, and bound to an immutable manifest, distinct session and exact planning or candidate identity. A trusted local binding SHALL own executable and effective CLI settings.

#### Scenario: Prepare and check an exact review
- **WHEN** the orchestrator uses `--prepare` and `--check` for a candidate, closure or charter-bound approach review
- **THEN** prepare and verify the exact diff, full base, plan and candidate identities, assigned files and approved gates and attachments offline. Approach mode instead binds the complete planning inventory, fixed charter, packet and retained ledger.

#### Scenario: Reject unsafe or changed exports
- **WHEN** input is invalid or stale, a file is unapproved, suspect content is detected, or the export contains a symlink or unsafe path
- **THEN** refuse launch and identify the failed check without exposing suspect bytes.

#### Scenario: Bounded oversized diff
- **WHEN** the exact review exceeds the limit for a single packet
- **THEN** account for every diff entry and required file in the bounded packet inventory. Missing, failed or inconsistent packets prevent complete acceptance.

#### Scenario: Reject request-controlled authority
- **WHEN** review content attempts to select a command, argument vector, credentials, environment, access override or unrelated path
- **THEN** reject the invalid request or treat content as review data according to the schema. A request cannot enlarge the allowed export or trusted launch settings.

### Requirement: Sealed and independently verifiable handovers
The reviewer SHALL retain raw captures separately from the extracted report and publish immutable, no-clobber `report.md`, `result.json` and `status.json` outside the checkout. `--verify` SHALL perform offline readback against independently retained identity and hashes before a handover can inform a delivery decision.

#### Scenario: Native verdict and exact binding
- **WHEN** a candidate or approach attempt completes
- **THEN** the handover preserves its literal native verdict and mode-specific receipt with exact target identity, and separates exit/completion, findings and acceptance
- **AND** readback refuses stale, partial, altered or contradictory results rather than deriving a clean verdict from an exit code or missing findings.

#### Scenario: Retry a malformed approach receipt
- **WHEN** a verified approach attempt has malformed receipt data and the retained same-binding launch retry is unused
- **THEN** it is retained but not admitted to the `charter-v1` ledger, and the orchestrator can start one fresh bounded attempt on identical inputs for zero correction cycles
- **AND** a second failure stops; packet-gap repair remains the existing separate charter decision.

### Requirement: Bounded safe worker capture
The shared adapter SHALL bound runtime and stdout/stderr, positively verify exact process-tree quiescence where termination is required, and refuse unsafe capture roots, existing destinations and oversized or non-byte publisher captures without overwriting retained evidence.

#### Scenario: Deadline or quota cannot imply completion
- **WHEN** a synthetic process tree survives a leader exit, breaches a deadline or exceeds either stream quota
- **THEN** capture remains bounded, native and supervisor outcomes stay distinct, and no completed result or replacement is allowed without the required termination or non-writing proof.

#### Scenario: Transport or publisher rejection
- **WHEN** a sink is an alias, symlink, non-regular or pre-existing destination, or publication is handed invalid or over-limit buffers
- **THEN** the adapter fails closed without modifying another file or publishing an admissible success.

### Requirement: Sealed candidate receipt rejection

A candidate receipt identity or schema validation failure SHALL yield a structured, sealed `receipt-invalid` status identifying the offending packet and preserve its captures. Offline verification SHALL reproduce the non-accepting outcome from the retained evidence.

#### Scenario: Candidate SHA mismatch after successful reads
- **WHEN** a candidate packet has full successful read coverage and a native result but its receipt repeats a different SHA
- **THEN** the runner seals a non-accepting status with the offending packet identity, retains its report and raw capture, and stops further packets
- **AND** offline readback verifies the rejection against the same request and export without a thrown reconstruction error or an admissible candidate handover.

### Requirement: Verified planning-path relocation for record-only closure

Candidate preparation and offline readback SHALL recognize a verified OpenSpec archive move for the exact change on a record-only closure commit while preserving frozen raw planning identity, the normalized plan digest and exact candidate binding.

#### Scenario: Byte-identical archive closure
- **WHEN** a record-only closure moves the complete tracked active planning inventory, including any admitted custom schema artifacts, into one canonical dated archive path for the same identity and preserves its bytes and modes
- **THEN** `--prepare`, `--check`, `--mode candidate` and `--verify` can use the moved inventory and review the actual closure diff and exact target SHA
- **AND** archived tasks may retain previously reviewed completion ticks under the existing normalization, while the move itself preserves task bytes.

#### Scenario: Archive ambiguity or changed content
- **WHEN** the move changes a planning byte or mode, omits or adds planning inputs, mixes active and archived copies, is ambiguous, uses an unsafe path, or includes out-of-scope source or current-spec edits
- **THEN** archive preparation fails before launch and cannot substitute a different change, predecessor, plan digest or candidate.

### Requirement: Offline review packet feasibility

Verify trusted launch settings and complete packet feasibility offline before exposure. Where a native turn cap applies, required whole-file reads SHALL fit within it with the applicable reserve. Every packet SHALL fit the wall-clock and evidence budgets.

#### Scenario: Packet at or beyond the configured boundary
- **WHEN** a whole-file audit is required and the CLI exposes a native turn cap
- **THEN** admit packets within the bound and required reserve. The existing pinned route keeps its ten-turn reserve.

#### Scenario: Invalid host budget or oversized packet
- **WHEN** limits or the independently pinned settings are missing, differ, or cannot accommodate a packet
- **THEN** report the offending packet and failed bound before provider exposure without dropping required inputs.

### Requirement: Trusted host binding before paid automatic exposure

Verify the external host configuration SHA-256 and durable reservation for the exact phase, input and effective settings before any billable invocation. The cost bound SHALL cover every planned session and any applicable probe. Other runs require the applicable separate authority.

#### Scenario: No matching pre-launch binding
- **WHEN** the trusted host input or reservation is absent, mismatched, stale or redeemed
- **THEN** refuse provider contact and preserve the original authority mode. Host settings and accounting data stay outside the packet.

### Requirement: Packet-scoped acceptance and finding paths
Review inputs SHALL bind file-specific acceptance to approved packet files. Prompts SHALL require canonical repository-relative citations from the assigned packet. Out-of-packet notes SHALL be retained as warnings without aborting remaining packets; they SHALL NOT substantiate an in-scope finding or zero-waiver acceptance.

#### Scenario: Cross-packet correction context
- **WHEN** a multi-packet run includes file-specific correction criteria
- **THEN** offline admission requires the criteria to be scoped to their actual packet files and retains common outcome criteria across packets.

#### Scenario: Absolute or unrelated finding path
- **WHEN** a reviewer cites an unrelated path or path assigned to another packet
- **THEN** retain a non-fatal warning and continue eligible packets, while the unsupported citation cannot pass acceptance without an evidenced resolution.

#### Scenario: Cross-packet finding remains open
- **WHEN** packet A reports a potential defect in a file assigned to packet B and packet B completes without resolving it
- **THEN** continue packet B, retain the finding and keep the aggregate non-accepting; acknowledgement alone does not close it.
- **AND** closure requires a verified fix and independent review bound to relevant supported evidence, or an independently supported unfounded disposition with evidence and reasoning.

#### Scenario: Unsafe or malformed citation
- **WHEN** a citation uses an absolute path, traversal alias, or malformed receipt identity
- **THEN** do not treat it as an accepted finding or evidence; preserve the applicable integrity and containment failure rules.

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

### Requirement: Bounded reviewer timeout configuration

Each invocation SHALL enforce a finite wall-clock timeout and verified process-tree settlement. Reviewer setup SHALL default `timeoutMs` to 300000 and cap it at 600000. Tighter held deadlines SHALL prevail.

#### Scenario: Validate the timeout boundary
- **WHEN** setup or runtime sees the default, an explicit 600000 value, or a value above the ceiling
- **THEN** retain the default and valid tighter pins, accept 600000 subject to tighter enclosing limits, and reject values above 600000.

#### Scenario: Timeout or cancellation leaves descendants
- **WHEN** the deadline expires, the worker stops, or its leader exits with children
- **THEN** the supervisor settles the original tree, checks the worktree again and preserves the bounded outcome. Unproved settlement prevents receipt acceptance or replacement launch.

### Requirement: Direct CLI reviewer sessions

The default independent Reviewer SHALL use a fresh non-interactive session with the selected installed CLI and normal host authentication on Linux, Windows and macOS. Launch SHALL use a trusted adapter and a manifest-verified disposable packet workspace outside the repository.

#### Scenario: Dispatch the selected supported CLI
- **WHEN** an authorized review selects `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy` with supported effective settings on the host
- **THEN** the adapter maps the approved model and supported reasoning effort into one fresh read-only review session per packet, without inherited session state, live checkout input, dedicated reviewer auth clones or relays
- **AND** unknown settings, an unavailable native invocation, or a mismatched session block the selected route without client or model substitution.

#### Scenario: Verify the real worktree across every outcome
- **WHEN** a reviewer starts against a verified copy of its assigned export members
- **THEN** capture the real worktree HEAD and complete Git status before launch and after process settlement, and verify tracked, staged and untracked review-relevant state against the preflight identity
- **AND** reject drift, missing observations, mutation of exported originals, or incomplete postflight on success, failure or timeout. Preserve diagnostic evidence without reverting operator files.

### Requirement: Strict offline review receipt replay

The reviewer SHALL publish independently verifiable evidence for the approved request and native output. Offline `--verify` SHALL require a unique framed receipt per assigned packet and verify the bound identity, contents and disposition under the integrated plan parent's proof policy and SHALL use whole-file read proof by default.

#### Scenario: Verify a complete receipt
- **WHEN** a settled fresh session ends with exactly one five-line receipt block between its `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT` marker lines, with valid schema and a consistent verdict and findings
- **THEN** offline replay permits ordinary prose ahead of the block and verifies the exact candidate SHA or complete raw planning identity, assigned packet paths and digests, session, coverage claim, and finding paths against the independently retained expectation and sealed evidence
- **AND** only paired supported structured Read events reconstructing every assigned file byte substantiate whole-file coverage. A receipt alone satisfies an accepting gate only under explicitly selected receipt-only proof, with no unresolved findings or waivers. Selection comes from the verified integrated parent. Standalone budget authority preserves the whole-file read default.

#### Scenario: Reject adverse output
- **WHEN** a frame is absent, repeated, malformed, truncated, ambiguous or stale, its end marker is followed by text, or the frame contains an unsafe path or inconsistent verdict or findings
- **THEN** offline replay refuses acceptance without network or profile access. It also rejects changed packet bytes, unverified settlement, dirty postflight, missing packets and unsupported coverage claims. Versioned candidate replay retains canonical unassigned citations as unresolved warnings.

### Requirement: Integrated review proof level selection

A Direct-CLI project SHALL choose receipt-only proof explicitly in the verified integrated plan parent. Whole-file read proof SHALL remain the default when no level is selected, and previously frozen reviews SHALL retain their pinned interpretation.

#### Scenario: Admit explicitly selected receipt-only proof
- **WHEN** the original integrated plan parent selects Level 1 (`receipt-only`) and the pinned reviewer supplies a verified fresh receipt for every assigned packet
- **THEN** approach, candidate, finish and closure gates accept that proof level when all their existing identity, integrity, gates, authority and zero-waiver predicates also pass
- **AND** configured supported Direct-CLI adapters are eligible at this level subject to exact native runtime and host qualification.

#### Scenario: Replay a standalone candidate
- **WHEN** a standalone versioned candidate uses an exact single-run grant
- **THEN** offline replay verifies the default whole-file proof against the independent expectation, retained status, complete receipts and structured reads.

#### Scenario: Enforce whole-file read proof
- **WHEN** the verified parent selects Level 2 (`whole-file-read`) or follows the original strict Direct-CLI default
- **THEN** a receipt without paired structured reads whose responses match each assigned file byte for byte cannot satisfy review acceptance
- **AND** unsupported clients or mismatched settings fail before exposure when detectable. Neither replay nor recovery retries under a weaker level.

#### Scenario: Refuse ambiguous or untrusted proof selection
- **WHEN** the requested level is unknown, duplicated, unverified, inconsistent across the bound inputs, or introduced only by the candidate, caller or host configuration
- **THEN** it cannot authorize weaker proof and inconsistent or invalid inputs block admission
- **AND** evidence sealed under an earlier verifier is replayed with that original policy, schema and pin.

### Requirement: Review proof provenance through protected finish

For a plan governed by the new selection contract, the verified review status, finish readiness and retained closeout `evidence/receipt.json` SHALL carry the level established from the original parent and actual sealed review evidence.

#### Scenario: Carry the level with the actual review identity
- **WHEN** a review is accepted for the exact approved identity at either level
- **THEN** record `proofLevel` as `receipt-only` or `whole-file-read` and retain the reviewed identity, seal and decision references
- **AND** a task-only child or eligible PR-fix lineage retains the actual reviewed SHA, the exact final head, existing ancestry and gate proofs, and the level of each required review. Closure retains its own distinct exact review.

#### Scenario: Reject unsupported provenance
- **WHEN** proof level is missing for a newly governed record, altered, weaker than policy, or inconsistent with the sealed review, finish or closeout evidence
- **THEN** admission or replay fails closed. Complete receipt-only review under Level 1 never claims whole-file evidence or waives findings.

### Requirement: Private host authentication for Direct-CLI reviewers

Claude, Codex and Pi SHALL have access to their approved normal host authentication during live review. Grok SHALL support native host authentication or an explicit XAI_API_KEY for integrated Level 1 review. Auth locations, credentials and private configuration SHALL remain outside reviewer exports and retained output. Credential-free metadata checks and independent binding of runtime controls SHALL remain mandatory.

#### Scenario: Use an authenticated host profile safely
- **WHEN** a supported pinned client has an approved host login without a provider API key in the shell
- **THEN** it can use that login through the native home or supported auth location while maintaining fresh sessions and existing read-only, ambient tooling, workspace and settlement controls.
- **AND** under Claude OAuth qualification at Level 2, ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN are absent at native invocation and structured whole-file-read evidence remains mandatory.

#### Scenario: Preserve other auth and role boundaries
- **WHEN** a qualified Grok Level 1 route selects explicit-key authentication
- **THEN** it may use XAI_API_KEY with its bounded disposable profile and required native controls while excluding arbitrary inherited configuration. Clients otherwise requiring disposable profiles retain those profiles and their approved auth requirements. Hermes and hermes-dev are ineligible for Direct-CLI review and probes.

### Requirement: Actionable private native-output diagnostics

Direct-CLI review SHALL retain a fixed-enum, secret-free reason whenever native sanitization fails and SHALL provide clear strict framing instructions.

#### Scenario: Diagnose an incompatible CLI or invalid receipt
- **WHEN** startup inventory, host path redaction, read coverage or stream schema verification rejects native output
- **THEN** the sealed launch and diagnostic log identify the reason class without copying raw output, credentials, unvalidated labels or private paths
- **AND** the framed-only prompt permits benign prose before `BEGIN_REVIEW_RECEIPT` and requires exactly one five-line receipt ending on its final logical line. The verifier rejects malformed framing, and text following `END_REVIEW_RECEIPT`.

### Requirement: Separately authorized reviewer smoke probe

The reviewer SHALL offer credential-free probe checks and an opt-in live probe for pinned Claude and for Grok, Codex and Pi on eligible Level 1 routes. The live probe SHALL use one tiny synthetic one-file packet, one fresh supervised invocation and an outer deadline of at most 30 seconds covering native startup through settlement.

#### Scenario: Check the compatibility of a pinned client
- **WHEN** a pinned runtime provides native cost controls and the operator separately authorizes the exact proof level and one bounded probe
- **THEN** the runner reserves the applicable amount, applies the native caps, and returns sealed evidence of complete scoped compatibility or a classified refusal.

#### Scenario: Check compatibility without a native dollar flag
- **WHEN** a pinned runtime lacks a native dollar cap
- **THEN** a live probe requires distinct exact single-run authority and verified bounded entitlement or an enforceable provider-side limit in addition to the same strict deadline and containment.
- **AND** the result identifies the actual controls. Missing safe bounds, unsettled processes, unexpected tooling or reused authority cause refusal; no probe authorizes another run or substitutes for qualification, approach review, candidate review or protected finish.

### Requirement: Targeted pull-request fix after an accepted checkbox-only child

Protected finish SHALL admit a single targeted PR-fix commit of one to three approved files after a verified checkbox-only acceptance child of the zero-waiver reviewed implementation commit. The sealed lineage SHALL preserve the three exact revision identities, distinct gate evidence and original check-run provenance through protected finish, integration and receipt replay.

#### Scenario: Review the small fix against its actual parent
- **WHEN** the accepted child is proven, the fix has that child as its only parent, and the complete declaration, changed and impacted postimages fit one targeted packet
- **THEN** one fresh independent zero-waiver delta review may cover the exact fix against the child while the full review retains its original coverage and reviewed SHA.
- **AND** the verifier proves the checkbox edge under the accepted task authority, independently checks gates on the three exact revisions and binds the original GitHub check runs to the child.

#### Scenario: Refuse an incomplete or substituted edge
- **WHEN** a task or mode edit is ineligible, a parent, original check, gate, session or scope differs, a relevant postimage is missing or changed, the packet cannot fit, or any finding or waiver remains
- **THEN** targeted finish acceptance fails closed. An eligible replacement route requires separately admitted full review at the actual candidate.

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps

Offline approach review replay SHALL preserve charter-v1 readiness for admitted declared deferrals and containment boundaries while blocking real coverage gaps and open in-scope ledger items.

#### Scenario: Valid declared limitations
- **WHEN** a complete zero-finding approach review has only valid charter-bound declared-deferral and containment-boundary limitations, no open in-scope ledger items, and satisfies the selected whole-file or receipt-only proof policy
- **THEN** replay preserves the admitted freeze-ready action and retains the limitations in the evidence.

#### Scenario: Real gap or unresolved in-scope item
- **WHEN** an approach receipt contains a packet-gap or another real coverage gap, or an in-scope ledger item remains open
- **THEN** replay cannot return freeze-ready.

#### Scenario: Candidate review remains strict
- **WHEN** a candidate review has any coverage limitation or fails its bound identity, receipt framing or selected proof requirements
- **THEN** the candidate cannot satisfy the existing zero-waiver acceptance gate.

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

### Requirement: Hash-bound correction receipt
New compact review receipts SHALL bind the full correction in the sealed request and export by SHA-256 of canonical JSON rather than echoing the object in terminal receipt identity.

#### Scenario: Replay matching correction
- **WHEN** a compact receipt has the exact canonical correction hash and the sealed request and export agree
- **THEN** offline replay verifies the full before and amended input inventories and accepts only if all other receipt and coverage controls pass.

#### Scenario: Tampering or incompatible schema
- **WHEN** correction bytes, hash, request, export or required inventories differ, or an unknown or mixed schema is presented
- **THEN** offline replay refuses acceptance; retained legacy receipts remain verifiable under their original schema and rules.

### Requirement: Actual review spend settlement
For newly adopted token budgets the durable ledger SHALL track token usage per run and change with a conservative bounded missing-telemetry policy. Unlimited mode SHALL omit token and USD caps while retaining deterministic loop guards. Previously frozen USD-based reviews SHALL retain their pinned accounting and replay rules.

#### Scenario: Budget preflight
- **WHEN** the provable upper bound for a run exceeds either remaining token limit
- **THEN** no packet launches.

#### Scenario: Valid actual cost
- **WHEN** a settled run supplies verified input, output and reasoning-token usage
- **THEN** account for each token once, retain provenance and prevent duplicate settlement.

#### Scenario: Missing or malformed telemetry
- **WHEN** required telemetry is absent
- **THEN** retain its conservative predeclared reservation against the durable change limit across invocations, including after a finite packet circuit breaker stops the run, without claiming measured usage.
- **WHEN** telemetry is malformed or unverified
- **THEN** fail closed and retain the bound until operator disposition.

#### Scenario: Outstanding reservation prevents reuse
- **WHEN** missing telemetry leaves a reservation outstanding and a subsequent run's bound plus that reservation would exceed the change token limit
- **THEN** reject the subsequent launch before provider contact until verified settlement or an explicitly authorized evidenced disposition changes the retained accounting.

#### Scenario: Unlimited subscription review
- **WHEN** a valid unlimited configuration is explicitly selected
- **THEN** impose no token or USD cap, but enforce finite packet or round limits and retain exact review evidence.

#### Scenario: Standalone budget and legacy replay
- **WHEN** an operator explicitly authorizes a standalone review without an OpenSpec parent
- **THEN** bind the selected versioned token or unlimited budget, limits, exact request, host and durable ledger to its admission; reject malformed or unbound configurations.
- **WHEN** replaying an existing standalone USD grant
- **THEN** verify it under its original pinned schema and authority without conversion or reset.

### Requirement: Bounded automatic review recovery
An adopted low-touch policy SHALL track finite automatic framing and transport retries and deterministic Cycle-1 approach baseline resets separately from the operator review-count cap, subject to original spend, identity, settlement and authority bounds.

#### Scenario: Eligible recovery
- **WHEN** a settled run has a classified invalid receipt, timeout or transport failure, or a Cycle-1 baseline reset clears correction on unchanged validated plan bytes
- **THEN** an eligible retry or reset consumes the automatic sub-allowance and a fresh worst-case reservation before launch without permanently consuming the operator review-count cap

#### Scenario: Exhausted or unsafe recovery
- **WHEN** the sub-allowance or spend is exhausted, identity or validated plan bytes differ, process settlement is unproved, or failure classification is uncertain
- **THEN** automatic recovery stops and no partial review is accepted

### Requirement: Review preparation deduplicates attachments
Review preparation SHALL omit an attachment already covered by the candidate diff or packet inventory and report the omitted paths in `deduplicatedAttachments` without reducing coverage or changing reviewed bytes.

#### Scenario: Redundant attachment
- **WHEN** an attachment is already included in the candidate packet inventory
- **THEN** preparation records its path and does not duplicate its bytes across packets

#### Scenario: Distinct attachment
- **WHEN** an attachment is not covered by the candidate inventory
- **THEN** preparation retains it in the review export under existing validation and coverage rules

### Requirement: Detached reviewer workspace automation preserves independence
Preparation SHALL offer automatic creation of a clean detached reviewer clone outside the target worktree and quarantine superseded clones without recursive deletion.

#### Scenario: Prepare a detached reviewer
- **WHEN** automatic detached workspace preparation is requested
- **THEN** it verifies a clean detached clone and workspace separation before review exposure

#### Scenario: Retire a superseded clone
- **WHEN** an identified superseded detached clone can be retired on the same filesystem
- **THEN** it is renamed into a private mode 0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine without deleting its contents

#### Scenario: Unsafe quarantine or separation
- **WHEN** safe separation, ownership or same-filesystem rename cannot be established
- **THEN** preparation stops without deleting or replacing the workspace

### Requirement: Orca worker interaction qualification
The worker workflow SHALL preserve the qualified Direct-CLI route when invoked from an Orca environment. It SHALL require independent qualification of native process, session identity, read-only and interaction boundaries before advertising an Orca same-session worker route.

#### Scenario: Orca is installed but unqualified
- **WHEN** an Orca environment is observed without matching worker interaction qualification
- **THEN** the workflow retains the explicitly selected qualified Direct-CLI route and does not infer a fallback or interaction capability from the environment

#### Scenario: Native interaction is qualified
- **WHEN** an Orca worker interaction route is separately qualified for the exact host and session boundary
- **THEN** it may be selected only under its existing role, authority and sandbox restrictions

### Requirement: Settle the original macOS reviewer under the hard no-fork limit

The macOS Direct-CLI supervisor SHALL prove that the reviewer cannot create processes before executable admission and apply the hard limit before client exec. It SHALL settle the exact original child and both capture pipes within the held time and resource bounds.

#### Scenario: An admitted no-fork reviewer exits
- **WHEN** the original unprivileged reviewer exits while Darwin group signaling reports an ambiguous permission observation
- **THEN** the supervisor uses the directly owned child exit and capture pipe settlement to determine completion
- **AND** it does not signal a numerically matching group on the no-fork route.

#### Scenario: A no-fork reviewer exceeds its deadline or is canceled
- **WHEN** the original child has not settled at a declared stop
- **THEN** the supervisor terminates only the still-owned child, retains the actual outcome, and reports settlement only after reaping and complete capture.

#### Scenario: Required containment or settlement cannot be established
- **WHEN** the process-creation denial probe or hard limit fails, the original child cannot be reaped, or its capture pipes remain unsettled
- **THEN** the review is refused or remains incomplete
- **AND** permission errors do not establish group absence on a route where descendants are possible.

### Requirement: AgY native-home review authentication
The Direct-CLI reviewer SHALL accept an approved private `native-home` authentication binding for `agy` at receipt-only proof level and support its offline and authorized live probes.

#### Scenario: Native home
- **WHEN** an `agy` host pins `authentication.mode` to `native-home` with an approved private home
- **THEN** the reviewer uses that home without requiring `GEMINI_API_KEY` or `modelProvider: gemini`, and keeps the home out of exported packets.

#### Scenario: API key compatibility
- **WHEN** a disposable API-key binding is selected
- **THEN** its existing Gemini provider and key requirements remain enforced.

### Requirement: Pinned bounded reviewer fallback
The reviewer SHALL allow an optional pinned fallback tuple and verify each receipt against the pinned model that actually ran the packet, while enforcing the original grant and spend ledger.

#### Scenario: Eligible upstream failure
- **WHEN** the pinned `agy` primary `claude-opus-5-5-medium` fails with verified upstream overload, rate limiting or model unavailability
- **THEN** the run may retry that packet on the pinned `gemini-4-carbon-medium` fallback within its original reservation and packet bounds.

#### Scenario: Unapproved model or failure
- **WHEN** a receipt names neither pinned model, or a failure is not an eligible upstream failure
- **THEN** fallback or receipt acceptance is refused.

### Requirement: Approach containment limitation classification
The charter review SHALL treat the read-only reviewer's inability to execute shell commands or rehash external files as a declared containment boundary, rather than a packet gap.

#### Scenario: Read-only sandbox
- **WHEN** a reviewer cannot execute a shell or access an external file due to its declared read-only sandbox
- **THEN** the receipt records the matching containment boundary without requesting packet repair.

#### Scenario: Missing packet input
- **WHEN** a required exported input is actually absent
- **THEN** the existing packet-gap procedure still applies.

### Requirement: Review convergence circuit breaker
New budget modes SHALL require a finite packet or round termination guard. The default round guard SHALL stop after two rounds and recommend a cross-family second opinion or an operator Decision Card.

#### Scenario: Non-convergence
- **WHEN** the configured guard is reached with unresolved findings
- **THEN** pause further automatic review and report the remaining findings and next decision options.

#### Scenario: Invalid guard or mode
- **WHEN** a budget mode, token bound or required guard is malformed, missing or unsupported
- **THEN** refuse admission before provider contact.

### Requirement: Offline review admission authoring
The review CLI SHALL provide one offline admission command that binds the retained expectation, host configuration and ledger using the existing runtime and ledger identity calculations, creates a private admission and immediately performs the ordinary offline verification.

#### Scenario: Valid token admission
- **WHEN** valid schema-2 token limits include positive overhead and all retained inputs match
- **THEN** the command writes `admission.json` with mode 0600 and reports the result of the same offline check used for separately authored admissions

#### Scenario: Invalid or mismatched inputs
- **WHEN** a budget, runtime, ledger identity or custody condition is invalid or mismatched
- **THEN** the command fails closed without authorizing or launching a review

### Requirement: Bounded whole-file review export

Direct-CLI preparation and offline readback SHALL support whole files up to and including 131,072 bytes. Preparation SHALL seal the complete bytes and preserve path and secret scanning and exact-candidate custody. The aggregate export, diff packet, packet feasibility and reviewer reply bounds SHALL continue to apply independently.

#### Scenario: Prepare changed project files above 64 KiB

- **WHEN** an otherwise admissible Direct-CLI candidate changes the workflow guide and the Direct-CLI review tests, and their exact postimages exceed 65,536 bytes but are within 131,072 bytes
- **THEN** preparation succeeds and offline readback verifies the sealed bytes and hashes against both complete postimages.

#### Scenario: Seal a file at the inclusive boundary

- **WHEN** preparation encounters an otherwise admissible whole file of 131,072 bytes
- **THEN** it can seal the complete file.

#### Scenario: Reject the first byte above the boundary

- **WHEN** a whole file is 131,073 bytes
- **THEN** preparation fails before reviewer exposure.

#### Scenario: Enforce the independent guards for larger files

- **WHEN** a whole file within the new bound fails path, secret, aggregate, packet feasibility or custody checks
- **THEN** preparation rejects the affected export before reviewer exposure.

### Requirement: Bounded cumulative review packet allowance

The reviewer SHALL enforce cumulative packet limits on the single change ledger independently of per-export limits, token limits, review counts and round counts. A signed packet extension SHALL bind the exact verified integrated policy revision that governs the frozen plan and ledger, as well as the applicable base caps and integrated ceiling.

#### Scenario: Default settings admit two multi-packet rounds

- **WHEN** the normal integrated delivery path creates a fresh ledger using the shipped prospective packet settings and reserves a one-packet charter and candidate rounds of five and six packets on that ledger
- **THEN** all three reservations succeed without a packet override or extension, with all other caps still enforced

#### Scenario: A valid signed extension raises the allowance on the existing ledger

- **GIVEN** the change has exhausted only its base cumulative packet allowance
- **WHEN** a valid signed extension raises that allowance within the governing integrated ceiling
- **THEN** newly authorized packets can be reserved on the same ledger without resetting its earlier reservations
- **AND** a packet beyond the extended allowance is denied, and replaying the grant adds no capacity

#### Scenario: Signed packet allowance fails closed

- **WHEN** a packet extension is over ceiling, stale, replayed, unsigned, modified, or bound to another plan or ledger
- **THEN** the reviewer rejects the extension and grants no additional packet authority

#### Scenario: Equal numeric caps do not authorize a different policy

- **WHEN** a correctly signed packet extension identifies a different policy revision with identical base caps and integrated ceiling
- **THEN** the reviewer rejects the extension before the ledger allowance changes

### Requirement: Resolved identity for cross-shell admission

The reviewer SHALL bind admission to trusted resolved tools and applicable configuration and runtime roots and preserve offline replay of existing evidence.

#### Scenario: Equivalent launching shells

- **WHEN** preparation and admission shells order PATH differently and resolve the same applicable trusted tools and roots
- **THEN** the ordering difference alone does not block admission

#### Scenario: Effective environment changes

- **WHEN** resolved tooling, configuration, or runtime identity changes
- **THEN** the mismatched prepared admission fails closed

### Requirement: Static-only AgY delta review

The qualified static-only AgY delta-review route SHALL enforce an effective command-tool denial and retain read-only containment and original-process settlement.

#### Scenario: Static reviewer requests command execution

- **WHEN** a qualified static-only AgY reviewer attempts a shell probe or test execution
- **THEN** the tool denies the request and no command starts

#### Scenario: Command denial cannot be verified

- **WHEN** the installed client or effective settings cannot prove the required command denial
- **THEN** the route remains unavailable

### Requirement: Verified bounded Git object reads for review exports

Direct-CLI preparation and offline replay SHALL use bounded, verified Git object reads and preserve export bytes, revision and lineage checks, and custody. Batch readers SHALL verify object identity, type, size, content and framing. Immutable reuse SHALL bind the current invocation, verified repository, object store, object format and exact revision or tree. Mutable repository and filesystem checks SHALL remain live.

#### Scenario: Equivalent exports across supported hosts

- **WHEN** preparation and offline replay read an admissible pinned candidate, including its plan, patch, preimages, postimages and fix evidence
- **THEN** batching and immutable reuse preserve the same bytes, packet membership, hashes and replay result as individually verified reads.

#### Scenario: Refuse malformed or contradictory Git output

- **WHEN** a batch reports a missing, wrong-type or oversized object, or supplies mismatched, reordered, truncated, corrupt or trailing data
- **THEN** the affected verification fails before reviewer exposure and no alternative object read admits the failed result.

#### Scenario: Recheck mutable state on repeated reads

- **WHEN** a repeated prepare or replay encounters changed repository topology, replace refs, grafts, alternates, attributes, index or sealed files
- **THEN** fresh checks apply the current safety and custody requirements, including refusing prohibited topology and recomputing attribute-sensitive diff bytes when reuse cannot be proved.

### Requirement: Reviewer package headroom

The reviewer package SHALL retain space for maintenance.

#### Scenario: Check the package inventory
- **WHEN** packaging the reviewer
- **THEN** ship at most 45 files, with preflight at most 45,000 bytes and skill guidance at most 5,800 characters.
