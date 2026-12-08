---
metadata_version: 1
artifact: spec
capability: contained-independent-review
---
# contained-independent-review Specification

## Purpose
Review exact approved exports independently with supported installed CLIs in disposable workspaces. Verify evidence offline.

## Requirements

### Requirement: Exact data-only review requests
Requests SHALL be versioned data bound to immutable manifest, distinct session and exact plan/candidate. Trusted local binding SHALL own executable and effective CLI settings.

#### Scenario: Prepare and check an exact review
- WHEN the orchestrator uses `--prepare` and `--check` for a candidate, closure or charter-bound approach review
- THEN prepare/verify offline the exact diff, full base/plan/candidate IDs, file assignments and approved gates/attachments; approach binds complete planning inventory, fixed charter, packet and retained ledger instead

#### Scenario: Reject unsafe or changed exports
- WHEN input is invalid or stale, a file is unapproved, suspect content is detected, or the export contains a symlink or unsafe path
- THEN reject launch and name failed check without leaking suspect bytes

#### Scenario: Bounded oversized diff
- WHEN exact review exceeds the limit for one packet
- THEN account for every diff entry and required file in bounded packets; missing, failed or inconsistent packets bar full acceptance

#### Scenario: Reject request-controlled authority
- WHEN review content attempts to select a command, argument vector, credentials, environment, access override or unrelated path
- THEN reject invalid requests or treat schema-admitted content as data; requests cannot expand exports or trusted settings

### Requirement: Sealed and independently verifiable handovers
The reviewer SHALL separate raw captures from the extracted report and publish immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Before delivery uses a handover, `--verify` SHALL check independently retained identity and hashes offline.

#### Scenario: Native verdict and exact binding
- WHEN a candidate or approach attempt completes
- THEN retain literal native verdict, mode-specific receipt and exact target; distinguish exit/completion, findings and acceptance
- AND readback rejects stale, partial, altered or contradictory results; exit code or absent findings cannot imply a clean verdict

#### Scenario: Retry a malformed approach receipt
- WHEN a verified approach attempt has malformed receipt data and retained same-binding launch retry is unused
- THEN retain it outside the `charter-v1` ledger; orchestrator may start one fresh bounded attempt over identical inputs for zero correction cycles
- AND stop on second failure; packet-gap repair stays a separate charter decision

### Requirement: Bounded safe worker capture
The adapter SHALL bound runtime and streams, prove exact process-tree quiescence when termination is required, and reject unsafe capture roots, existing destinations and oversized or non-byte publisher captures without clobbering evidence.

#### Scenario: Deadline or quota cannot imply completion
- WHEN a synthetic process tree survives a leader exit, breaches a deadline or exceeds either stream quota
- THEN bound capture, distinguish native/supervisor outcomes and allow completion or replacement only with required termination or non-writing proof

#### Scenario: Transport or publisher rejection
- WHEN a sink is an alias, symlink, non-regular or pre-existing destination, or publication is handed invalid or over-limit buffers
- THEN fail closed without altering another file or publishing admissible success

### Requirement: Sealed candidate receipt rejection
Candidate receipt identity/schema failures SHALL seal structured `receipt-invalid`, name the packet and retain captures. Offline verification SHALL reproduce rejection from retained evidence.

#### Scenario: Candidate SHA mismatch after successful reads
- WHEN a candidate packet has full successful read coverage and a native result but its receipt repeats a different SHA
- THEN seal rejection with offending packet ID, retain report/raw capture and stop further packets
- AND replay rejection against identical request/export without reconstruction exceptions or candidate admission

### Requirement: Verified planning-path relocation for record-only closure
Preparation and offline readback SHALL recognize verified record-only OpenSpec archive moves for the exact change, preserving frozen raw planning identity, normalized digest and exact candidate binding.

#### Scenario: Byte-identical archive closure
- WHEN record-only closure moves all tracked active planning, including admitted custom schema artifacts, to one canonical dated archive path for that identity with unchanged bytes/modes
- THEN `--prepare`, `--check`, `--mode candidate` and `--verify` use the moved inventory and actual closure diff/exact target SHA
- AND archived tasks may retain reviewed ticks under existing normalization; relocation preserves bytes

#### Scenario: Archive ambiguity or changed content
- WHEN move changes planning bytes/modes, omits/adds inputs, mixes active/archive copies, is ambiguous, uses unsafe paths or includes out-of-scope source/current-spec edits
- THEN fail before launch; never substitute change, predecessor, digest or candidate

### Requirement: Offline review packet feasibility
Verify trusted launch settings and full packet feasibility offline before exposure. Required whole-file reads SHALL fit any native turn cap with reserve; every packet SHALL fit time/evidence budgets.

#### Scenario: Packet at or beyond the configured boundary
- WHEN a whole-file audit is required and the CLI exposes a native turn cap
- THEN admit within cap including reserve; retain pinned ten-turn reserve

#### Scenario: Invalid host budget or oversized packet
- WHEN limits or the independently pinned settings are missing, differ, or cannot accommodate a packet
- THEN name offending packet/bound before provider exposure; drop no required inputs

### Requirement: Trusted host binding before paid automatic exposure
Verify external host config SHA-256 and durable reservation for exact phase, input and effective settings before billing. Cost bound SHALL cover all sessions/probes. Other runs need applicable separate authority.

#### Scenario: No matching pre-launch binding
- WHEN the trusted host input or reservation is absent, mismatched, stale or redeemed
- THEN refuse provider contact, retain authority mode and exclude host settings/accounting from packets

### Requirement: Packet-scoped acceptance and finding paths
Bind file-specific acceptance to approved packet files. Prompts SHALL require canonical repo-relative assigned-path citations. Retain out-of-packet notes as warnings and continue packets. They SHALL NOT substantiate an in-scope finding or zero-waiver acceptance.

#### Scenario: Cross-packet correction context
- WHEN a multi-packet run includes file-specific correction criteria
- THEN offline admission binds file criteria to their packet and keeps common outcome criteria across packets

#### Scenario: Absolute or unrelated finding path
- WHEN a reviewer cites an unrelated path or path assigned to another packet
- THEN warn without aborting eligible packets; unsupported citations need evidenced resolution before acceptance

#### Scenario: Cross-packet finding remains open
- WHEN packet A reports a potential defect in a file assigned to packet B and packet B completes without resolving it
- THEN continue packet B, retain the finding and keep the aggregate non-accepting; acknowledgement alone does not close it.
- AND require verified fix plus independent review bound to supported evidence, or independent evidenced and reasoned unfounded disposition

#### Scenario: Unsafe or malformed citation
- WHEN a citation uses an absolute path, traversal alias, or malformed receipt identity
- THEN admit neither finding nor evidence; enforce applicable integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics
Paid review SHALL reserve durable budget before launch and retain qualified host concurrency bounds, optional `interPacketDelayMs` and private sanitized diagnostics.

#### Scenario: Multi-packet pacing
- WHEN concurrency is omitted or set to 1
- THEN run serially; pace next eligible start after settlement; no single-packet delay

#### Scenario: Pinned concurrent execution
- WHEN an authorized review has multiple packets
- THEN pace starts within deadlines/reservations, cap concurrency and bind results to packet regardless of completion order
- AND failure/cancellation stops new launches, settles siblings, excludes sensitive diagnostics from exports and prevents partial acceptance; separately admitted exact retry may reuse valid evidence below

#### Scenario: Invalid configuration or unproved isolation
- WHEN launch settings exceed the permitted range or packet isolation cannot be proved
- THEN refuse unproved config; independently admitted serial runs use matching settings

#### Scenario: Classified upstream refusal
- WHEN the CLI exposes rate-limit, overload or authentication refusal
- THEN retain bounded failure class; exclude raw headers, bodies and credentials

### Requirement: Bounded reviewer timeout configuration
Each invocation SHALL enforce finite wall time and verified tree settlement. Set reviewer `timeoutMs` to 300000 by default, at most 600000. Tighter deadlines prevail.

#### Scenario: Validate the timeout boundary
- WHEN setup or runtime sees the default, an explicit 600000 value, or a value above the ceiling
- THEN keep default and tighter valid pins; admit 600000 within enclosing limits; reject higher

#### Scenario: Timeout or cancellation leaves descendants
- WHEN the deadline expires, the worker stops, or its leader exits with children
- THEN settle original tree, recheck worktree and retain bounded outcome; unproved settlement bars acceptance or replacement

### Requirement: Direct CLI reviewer sessions
The default independent Reviewer SHALL use a fresh noninteractive installed CLI session with normal host auth on Linux, Windows and macOS, using a trusted adapter and manifest-verified disposable packet workspace outside the repo.

#### Scenario: Dispatch the selected supported CLI
- WHEN authorized review selects `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy` with supported host settings
- THEN map approved model and supported reasoning effort to one fresh read-only session per packet; exclude prior state, live checkout inputs, reviewer auth clones and relays
- AND unknown settings, unavailable invocation or mismatched session block the selected route; no client/model fallback

#### Scenario: Verify the real worktree across every outcome
- WHEN a reviewer starts against a verified copy of its assigned export members
- THEN capture real worktree HEAD and full Git status pre-launch/post-settlement; compare review-relevant tracked, staged and untracked state to preflight
- AND reject drift, missing observations, changed export originals or incomplete postflight on any outcome; keep diagnostics and operator files

### Requirement: Strict offline review receipt replay
Publish independently verifiable request/output evidence. Offline `--verify` SHALL require one framed receipt per assigned packet and check bound identity, contents and disposition under integrated-parent proof policy (default whole-file reads).

#### Scenario: Verify a complete receipt
- WHEN a settled fresh session ends with one valid five-line block between `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT` with consistent verdict/findings
- THEN replay allows preceding prose and checks exact candidate SHA or full raw plan identity, packet paths/digests, session, coverage claim and finding paths against retained independent expectation and sealed evidence
- AND only paired supported structured Read events reconstructing all assigned bytes prove whole-file coverage. Receipt alone passes only under verified integrated-parent receipt-only policy with zero findings/waivers unresolved. Standalone budget authority retains whole-file default.

#### Scenario: Reject adverse output
- WHEN frame is absent, repeated, malformed, truncated, ambiguous or stale, text follows the end marker, or receipt has unsafe paths or inconsistent verdict/findings
- THEN reject offline without network/profile access. Changed bytes, unverified settlement, dirty postflight, missing packets and unproved coverage also fail. Versioned candidate replay retains canonical unassigned citations as unresolved warnings.

### Requirement: Integrated review proof level selection
Receipt-only SHALL be selected explicitly by verified integrated plan parent. Default to whole-file evidence; frozen reviews SHALL keep pinned interpretation.

#### Scenario: Admit explicitly selected receipt-only proof
- WHEN original integrated parent selects Level 1 (`receipt-only`) and pinned reviewer supplies fresh verified receipts for every assigned packet
- THEN approach, candidate, finish and closure accept that level only when existing identity, integrity, gates, authority and zero-waiver predicates pass
- AND configured supported Direct-CLI adapters are eligible at this level subject to exact native runtime and host qualification.

#### Scenario: Replay a standalone candidate
- WHEN a standalone versioned candidate uses an exact single-run grant
- THEN replay verifies default whole-file proof against independent expectation, retained status, complete receipts and structured reads

#### Scenario: Enforce whole-file read proof
- WHEN verified parent selects Level 2 (`whole-file-read`) or follows original strict Direct-CLI default
- THEN a receipt without paired structured reads whose responses match each assigned file byte for byte cannot satisfy review acceptance
- AND fail detectable unsupported clients/settings before exposure; neither replay nor recovery weakens proof level

#### Scenario: Refuse ambiguous or untrusted proof selection
- WHEN level is unknown, duplicate, unverified, inconsistent across inputs or introduced only by candidate, caller or host config
- THEN it cannot authorize weaker proof and inconsistent or invalid inputs block admission
- AND evidence sealed under an earlier verifier is replayed with that original policy, schema and pin.

### Requirement: Review proof provenance through protected finish
Newly governed plans SHALL carry the original-parent proof level backed by sealed review in verified status, finish readiness and closeout `evidence/receipt.json`.

#### Scenario: Carry the level with the actual review identity
- WHEN a review is accepted for exact approved identity at either level
- THEN record `proofLevel` as `receipt-only` or `whole-file-read` and retain the reviewed identity, seal and decision references
- AND task-only/eligible PR-fix lineage retains reviewed SHA, exact final HEAD, ancestry/gate proofs and each required review level; closure keeps its own exact review

#### Scenario: Reject unsupported provenance
- WHEN proof level is missing for a newly governed record, altered, weaker than policy, or inconsistent with sealed review, finish or closeout evidence
- THEN admission or replay fails closed. Complete receipt-only review under Level 1 never claims whole-file evidence or waives findings.

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude, Codex and Pi SHALL access approved normal host auth. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Keep auth locations, credentials and private config out of exports and retained output. Credential-free metadata checks and independent runtime-control binding SHALL persist.

#### Scenario: Use an authenticated host profile safely
- WHEN a supported pinned client has an approved host login without a provider API key in the shell
- THEN use native home or supported auth location with fresh sessions and unchanged read-only, ambient tooling, workspace and settlement controls
- AND Claude Level 2 OAuth invocation excludes ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and still requires structured whole-file reads

#### Scenario: Preserve other auth and role boundaries
- WHEN a qualified Grok Level 1 route selects explicit-key authentication
- THEN permit XAI_API_KEY with bounded disposable profile and required native controls; exclude arbitrary inherited config. Other clients keep required disposable profiles and approved auth. Hermes/hermes-dev remain ineligible for Direct-CLI review/probes.

### Requirement: Actionable private native-output diagnostics
Direct-CLI SHALL retain a secret-free enum reason on native sanitization failure and provide clear strict-framing instructions.

#### Scenario: Diagnose an incompatible CLI or invalid receipt
- WHEN startup inventory, host path redaction, read coverage or stream schema verification rejects native output
- THEN sealed launch and diagnostics identify reason class without raw output, secrets, unvalidated labels or private paths
- AND prompt allows benign prose before `BEGIN_REVIEW_RECEIPT` and requires exactly one five-line receipt on the final logical lines; reject malformed frames or text after `END_REVIEW_RECEIPT`

### Requirement: Separately authorized reviewer smoke probe
Offer credential-free probes and opt-in live probes for pinned Claude and eligible Level 1 Grok, Codex and Pi. Live probe SHALL use one tiny synthetic one-file packet, one fresh supervised run and ≤30 s from startup through settlement.

#### Scenario: Check the compatibility of a pinned client
- WHEN a pinned runtime provides native cost controls and the operator separately authorizes exact proof level and one bounded probe
- THEN reserve applicable spend, apply native caps and seal complete scoped compatibility or classified refusal

#### Scenario: Check compatibility without a native dollar flag
- WHEN a pinned runtime lacks a native dollar cap
- THEN require distinct exact single-run authority and verified bounded entitlement or enforced provider cap, plus the same deadline and containment
- AND identify effective controls; refuse unsafe bounds, unsettled processes, unexpected tools or reused authority. Probe grants no other run and substitutes for no qualification, approach/candidate review or protected finish.

### Requirement: Targeted pull-request fix after an accepted checkbox-only child
Protected finish SHALL admit one targeted PR-fix commit touching 1–3 approved files after the verified checkbox-only child of a zero-waiver reviewed commit. Preserve all three exact SHAs, distinct gates and original check-run provenance through finish, integration and replay.

#### Scenario: Review the small fix against its actual parent
- WHEN verified accepted child is sole fix parent; complete declaration, changed and impacted postimages fit one targeted packet
- THEN one fresh independent zero-waiver delta review may cover exact fix vs child; full review keeps original scope and SHA
- AND verify checkbox edge under accepted task authority, check gates independently on all three SHAs and bind original GitHub checks to child

#### Scenario: Refuse an incomplete or substituted edge
- WHEN task/mode edit is ineligible; parent, original check, gate, session or scope differs; needed postimage is missing/changed; packet is too large; or findings/waivers remain
- THEN targeted finish acceptance fails closed. An eligible replacement route requires separately admitted full review at actual candidate.

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps
Offline replay SHALL preserve charter-v1 readiness for admitted declared deferrals and containment limits and block real coverage gaps/open in-scope ledger items.

#### Scenario: Valid declared limitations
- WHEN complete approach review has zero findings, only valid charter-bound deferrals/containment limits, no open in-scope items and selected whole-file/receipt-only proof
- THEN replay preserves the admitted freeze-ready action and retains the limitations in the evidence.

#### Scenario: Real gap or unresolved in-scope item
- WHEN an approach receipt contains a packet-gap or another real coverage gap, or an in-scope ledger item remains open
- THEN replay cannot return freeze-ready.

#### Scenario: Candidate review remains strict
- WHEN a candidate review has any coverage limitation or fails its bound identity, receipt framing or selected proof requirements
- THEN the candidate cannot satisfy existing zero-waiver acceptance gate.

### Requirement: Exact packet receipt retry
Independently admitted receipt-framing-only retries SHALL retain valid packets from the same review without admitting incomplete coverage.

#### Scenario: Retry a framing failure
- WHEN retained packets have valid seals, failed packet is receipt-invalid only and all original processes settled
- THEN a fresh isolated session may retry with a new reservation bound to unchanged export SHA-256, HEAD, config SHA-256, assignment and original review ID
- AND verify original/replacement packets, complete zero-waiver coverage, integrity and settlement offline before acceptance

#### Scenario: Refuse unsafe reuse
- WHEN identity, scope, config, bytes, settlement or classification differs/is uncertain, or other findings remain open
- THEN reject partial reuse and require the full independently admitted review route

### Requirement: Local fix-cycle delta review
The reviewer SHALL admit local fix review only with verified reviewed parent, complete bounded packet, exact lineage and zero waivers.

#### Scenario: Eligible local correction
- WHEN direct child edits ≤3 files for 1–2 low-severity findings from retained independent parent review; full declaration, impacted postimages and fix fit one packet
- THEN fresh independent review covers exact child vs parent; replay verifies parent review, dispositions, full coverage and zero open findings/waivers
- AND exact-child gates remain required and original parent review identity is retained

#### Scenario: Ineligible correction
- WHEN the lineage, severity, scope, completeness or proof cannot be established, or the fix introduces an uncovered change
- THEN reject the delta route and require a full independently admitted review of exact child

### Requirement: Qualified review concurrency
Higher concurrency SHALL require separate qualification of pinned host, rate limits, containment and reservations for that value.

#### Scenario: Select concurrency
- WHEN a config selects a value from three through five
- THEN admit only exact qualified host, bounded reservations and process isolation; else fail or use independently admitted lower qualified setting

### Requirement: Hash-bound correction receipt
Compact receipts SHALL bind full correction in sealed request/export via canonical JSON SHA-256; terminal identity omits the object.

#### Scenario: Replay matching correction
- WHEN a compact receipt has exact canonical correction hash and the sealed request and export agree
- THEN offline replay verifies the full before and amended input inventories and accepts only if other receipt and coverage controls pass.

#### Scenario: Tampering or incompatible schema
- WHEN correction bytes, hash, request, export or required inventories differ, or an unknown or mixed schema is presented
- THEN offline replay refuses acceptance; retained legacy receipts remain verifiable under their original schema and rules.

### Requirement: Actual review spend settlement
New token budgets SHALL track usage per run and change in the durable ledger with conservative bounded missing-telemetry handling. Unlimited omits token/USD caps but keeps deterministic loop guards. Frozen USD reviews retain accounting/replay pins.

#### Scenario: Budget preflight
- WHEN the provable upper bound for a run exceeds either remaining token limit
- THEN no packet launches.

#### Scenario: Valid actual cost
- WHEN a settled run supplies verified input, output and reasoning-token usage
- THEN account for each token once, retain provenance and prevent duplicate settlement.

#### Scenario: Missing or malformed telemetry
- WHEN required telemetry is absent
- THEN keep the conservative declared reservation against the same change limit across runs, even after finite packet circuit-breaker stops; claim no measured usage
- WHEN telemetry is malformed or unverified
- THEN fail closed and retain the bound until operator disposition.

#### Scenario: Outstanding reservation prevents reuse
- WHEN missing telemetry keeps a hold whose sum with a later run's bound exceeds the change token cap
- THEN refuse before provider contact until verified settlement or expressly authorized evidenced disposition changes accounting

#### Scenario: Unlimited subscription review
- WHEN a valid unlimited config is explicitly selected
- THEN impose no token or USD cap, but enforce finite packet or round limits and retain exact review evidence.

#### Scenario: Standalone budget and legacy replay
- WHEN an operator explicitly authorizes a standalone review without an OpenSpec parent
- THEN bind versioned token/unlimited budget, caps, exact request, host and durable ledger to admission; reject malformed/unbound config
- WHEN replaying an existing standalone USD grant
- THEN verify it under its original pinned schema and authority without conversion or reset.

### Requirement: Bounded automatic review recovery
Adopted low-touch SHALL count finite automatic framing/transport retries and deterministic Cycle-1 resets separately from review count, retaining spend, identity, settlement and authority bounds.

#### Scenario: Eligible recovery
- WHEN a settled run has classified invalid receipt, timeout or transport failure; or Cycle-1 baseline reset clears correction on identical validated plan bytes
- THEN consume automatic allowance and fresh worst-case reservation before launch without permanently consuming operator review count

#### Scenario: Exhausted or unsafe recovery
- WHEN allowance/spend is spent, identity or validated bytes differ, settlement is unproved or classification uncertain
- THEN automatic recovery stops and no partial review is accepted

### Requirement: Review preparation deduplicates attachments
Preparation SHALL omit attachments already in diff/packet inventory and report in `deduplicatedAttachments` without coverage or byte changes.

#### Scenario: Redundant attachment
- WHEN an attachment is already included in the candidate packet inventory
- THEN preparation records its path and does not duplicate its bytes across packets

#### Scenario: Distinct attachment
- WHEN an attachment is not covered by the candidate inventory
- THEN preparation retains it in the review export under existing validation and coverage rules

### Requirement: Detached reviewer workspace automation preserves independence
Preparation SHALL offer a clean detached reviewer clone outside target worktree and quarantine superseded clones without recursive deletion.

#### Scenario: Prepare a detached reviewer
- WHEN automatic detached workspace preparation is requested
- THEN it verifies a clean detached clone and workspace separation before review exposure

#### Scenario: Retire a superseded clone
- WHEN an identified superseded detached clone can be retired on the same filesystem
- THEN it is renamed into a private mode 0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine without deleting its contents

#### Scenario: Unsafe quarantine or separation
- WHEN safe separation, ownership or same-filesystem rename cannot be established
- THEN preparation stops without deleting or replacing the workspace

### Requirement: Orca worker interaction qualification
The worker workflow SHALL preserve qualified Direct-CLI from Orca. Advertise Orca same-session workers only after independent process, session ID, read-only and interaction qualification.

#### Scenario: Orca is installed but unqualified
- WHEN an Orca environment is observed without matching worker interaction qualification
- THEN retain explicitly selected qualified Direct-CLI; infer no fallback or interaction from env

#### Scenario: Native interaction is qualified
- WHEN an Orca worker interaction route is separately qualified for exact host and session boundary
- THEN it may be selected only under its existing role, authority and sandbox restrictions

### Requirement: Settle the original macOS reviewer under the hard no-fork limit
macOS supervisor SHALL prove process creation impossible before admitting reviewer executable and apply hard limit before exec. Settle the original child and both pipes within held time and resource limits.

#### Scenario: An admitted no-fork reviewer exits
- WHEN original unprivileged reviewer exits while Darwin group signaling reports an ambiguous permission observation
- THEN the supervisor uses the directly owned child exit and capture pipe settlement to determine completion
- AND it does not signal a numerically matching group on the no-fork route.

#### Scenario: A no-fork reviewer exceeds its deadline or is canceled
- WHEN original child has not settled at a declared stop
- THEN the supervisor terminates only the still-owned child, retains the outcome and reports settlement only after reaping and complete capture

#### Scenario: Required containment or settlement cannot be established
- WHEN the process-creation denial probe or hard limit fails, original child cannot be reaped, or its capture pipes remain unsettled
- THEN the review is refused or remains incomplete
- AND permission errors do not establish group absence on a route where descendants are possible.

### Requirement: AgY native-home review authentication
Direct-CLI SHALL support approved private AgY `native-home` at receipt-only level and its offline/authorized live probes.

#### Scenario: Native home
- WHEN an `agy` host pins `authentication.mode` to `native-home` with an approved private home
- THEN use that home without `GEMINI_API_KEY` or `modelProvider: gemini`; exclude it from exports

#### Scenario: API key compatibility
- WHEN a disposable API-key binding is selected
- THEN retain existing Gemini provider/key requirements

### Requirement: Pinned bounded reviewer fallback
The reviewer SHALL allow optional pinned fallback; verify receipts against the pinned model that ran each packet and enforce original grant/ledger.

#### Scenario: Eligible upstream failure
- WHEN pinned `agy` primary `claude-opus-5-5-medium` fails with verified upstream overload, rate limiting or model unavailability
- THEN the run may retry the packet with pinned `gemini-4-carbon-medium` fallback within original reservation/packet bounds

#### Scenario: Unapproved model or failure
- WHEN a receipt names neither pinned model, or a failure is not an eligible upstream failure
- THEN refuse fallback or receipt acceptance

### Requirement: Approach containment limitation classification
Charter review SHALL classify a read-only reviewer's inability to run shell or rehash external files as a declared containment limit, not a packet gap.

#### Scenario: Read-only sandbox
- WHEN a reviewer cannot execute a shell or access an external file due to its declared read-only sandbox
- THEN record matching containment boundary without seeking packet repair

#### Scenario: Missing packet input
- WHEN a required exported input is actually absent
- THEN follow existing packet-gap procedure

### Requirement: Review convergence circuit breaker
New budgets SHALL require finite packet or round guards. The default round guard SHALL stop after two rounds and recommend a cross-family second opinion or operator Decision Card.

#### Scenario: Non-convergence
- WHEN configured guard is reached with unresolved findings
- THEN pause automatic review; show remaining findings and decision options

#### Scenario: Invalid guard or mode
- WHEN a budget mode, token bound or required guard is malformed, missing or unsupported
- THEN refuse admission before provider contact.

### Requirement: Offline review admission authoring
One offline CLI command SHALL bind retained expectation, host and ledger with existing runtime/ledger identities, write private admission and immediately run normal offline verification.

#### Scenario: Valid token admission
- WHEN valid schema-2 token limits include positive overhead and all retained inputs match
- THEN write mode-0600 `admission.json`; report the same offline check as separate admissions

#### Scenario: Invalid or mismatched inputs
- WHEN a budget, runtime, ledger identity or custody condition is invalid or mismatched
- THEN fail closed without granting or launching review

### Requirement: Bounded whole-file review export
The reviewer SHALL support whole files ≤131,072 bytes in Direct-CLI preparation/replay. Seal full bytes; retain path/secret scans and exact-candidate custody. Aggregate export, diff packet, feasibility and reply bounds still apply independently.

#### Scenario: Prepare changed project files above 64 KiB
- WHEN eligible Direct-CLI candidate changes the workflow guide and Direct-CLI review tests with exact postimages >65,536 and ≤131,072 bytes
- THEN prepare and replay sealed bytes/hashes against both full postimages

#### Scenario: Seal a file at the inclusive boundary
- WHEN preparation encounters an otherwise admissible whole file of 131,072 bytes
- THEN seal the whole file

#### Scenario: Reject the first byte above the boundary
- WHEN a whole file is 131,073 bytes
- THEN fail before reviewer exposure

#### Scenario: Enforce the independent guards for larger files
- WHEN a whole file within the new bound fails path, secret, aggregate, packet feasibility or custody checks
- THEN reject export before reviewer exposure

### Requirement: Bounded cumulative review packet allowance
Enforce cumulative packets in one change ledger independently of per-export, token, review and round bounds. Signed extensions SHALL bind exact verified integrated policy governing plan/ledger plus base caps and integrated ceiling.

#### Scenario: Default settings admit two multi-packet rounds
- WHEN integrated delivery creates a fresh ledger with shipped prospective settings and reserves one charter packet and candidate rounds of five and six
- THEN admit all three reservations without packet overrides/extensions, preserving other caps

#### Scenario: A valid signed extension raises the allowance on the existing ledger
- GIVEN the change has exhausted only its base cumulative packet allowance
- WHEN a valid signed extension raises that allowance within the governing integrated ceiling
- THEN reserve newly authorized packets on the same ledger without resetting reservations
- AND deny beyond extension; replay grants no capacity

#### Scenario: Signed packet allowance fails closed
- WHEN a packet extension is over ceiling, stale, replayed, unsigned, modified, or bound to another plan or ledger
- THEN reject extension without adding packet authority

#### Scenario: Equal numeric caps do not authorize a different policy
- WHEN a correctly signed packet extension identifies a different policy revision with identical base caps and integrated ceiling
- THEN reject before ledger allowance changes

### Requirement: Resolved identity for cross-shell admission
Admission SHALL bind trusted resolved tools and applicable config/runtime roots, retaining offline replay of existing evidence.

#### Scenario: Equivalent launching shells
- WHEN preparation and admission shells order PATH differently and resolve the same applicable trusted tools and roots
- THEN ordering alone does not block admission

#### Scenario: Effective environment changes
- WHEN resolved tooling, config, or runtime identity changes
- THEN fail closed on mismatched admission

### Requirement: Static-only AgY delta review
Qualified static AgY delta review SHALL deny command tools effectively, enforce read-only containment and settle the original process.

#### Scenario: Static reviewer requests command execution
- WHEN a qualified static-only AgY reviewer attempts a shell probe or test execution
- THEN the tool denies the request and no command starts

#### Scenario: Command denial cannot be verified
- WHEN the installed client or effective settings cannot prove required command denial
- THEN the route remains unavailable

### Requirement: Verified bounded Git object reads for review exports
Direct-CLI preparation/replay SHALL use bounded verified Git reads, preserving export bytes, revision/lineage checks and custody. Verify batch object ID, type, size, content and framing. Bind immutable reuse to invocation, verified repo/store, format and exact revision/tree. Keep mutable repo/filesystem checks live.

#### Scenario: Equivalent exports across supported hosts
- WHEN preparation and offline replay read an admissible pinned candidate, including its plan, patch, preimages, postimages and fix evidence
- THEN batching/reuse preserve individual verified reads' bytes, packet membership, hashes and replay

#### Scenario: Refuse malformed or contradictory Git output
- WHEN a batch reports a missing, wrong-type or oversized object, or supplies mismatched, reordered, truncated, corrupt or trailing data
- THEN fail before reviewer exposure; no alternative read admits the failed result

#### Scenario: Recheck mutable state on repeated reads
- WHEN a repeated prepare or replay encounters changed repo topology, replace refs, grafts, alternates, attributes, index or sealed files
- THEN apply current safety/custody checks, rejecting forbidden topology and recomputing attribute-sensitive diff bytes if reuse is unproved

### Requirement: Reviewer package headroom
The reviewer package SHALL retain space for maintenance.

#### Scenario: Check the package inventory
- WHEN packaging the reviewer
- THEN ship ≤45 files, preflight ≤45,000 bytes and skill guidance ≤5,800 characters
