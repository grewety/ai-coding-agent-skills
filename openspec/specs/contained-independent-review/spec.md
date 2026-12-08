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
Versioned data requests SHALL bind immutable manifest, distinct session and exact plan/candidate. Trusted local binding SHALL select executable and effective CLI settings.
#### Scenario: Prepare/check
- WHEN the orchestrator uses `--prepare` and `--check` for a candidate, closure or charter-bound approach review
- THEN prepare/check exact diff, full base/plan/candidate IDs, assignments and approved gates/attachments offline. Approach binds complete plan inventory, pinned charter, packet and retained ledger instead
#### Scenario: Unsafe export
- WHEN input is invalid or stale, a file is unapproved, suspect content is detected, or the export contains a symlink or unsafe path
- THEN reject launch and name failed check without leaking suspect bytes
#### Scenario: Oversized diff
- WHEN exact review exceeds the limit for one packet
- THEN account for every diff entry and required file in bounded packets; missing, failed or inconsistent packets bar full acceptance
#### Scenario: Request authority
- WHEN review content attempts to select a command, argument vector, credentials, environment, access override or unrelated path
- THEN reject invalid requests or treat schema-admitted content as data; requests cannot expand exports or trusted settings

### Requirement: Sealed and independently verifiable handovers
Reviewer SHALL publish raw captures separately from the extracted report and write immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Before delivery use, `--verify` SHALL verify independent identity and hashes offline.
#### Scenario: Native verdict
- WHEN a candidate or approach attempt completes
- THEN retain literal native verdict, mode-specific receipt and exact target; distinguish exit/completion, findings and acceptance
- AND readback rejects stale, partial, altered or contradictory results; exit code or absent findings cannot imply a clean verdict
#### Scenario: Malformed approach retry
- WHEN a verified approach attempt has malformed receipt data and retained same-binding launch retry is unused
- THEN retain it outside the `charter-v1` ledger; orchestrator may start one fresh bounded attempt over identical inputs for zero correction cycles
- AND stop on second failure; packet-gap repair stays a separate charter decision

### Requirement: Bounded safe worker capture
Adapter SHALL bound time/streams, prove exact tree quiescence if termination is needed, and reject unsafe roots, existing destinations and oversized/non-byte captures without clobbering evidence.
#### Scenario: Deadline or quota
- WHEN a synthetic process tree survives a leader exit, breaches a deadline or exceeds either stream quota
- THEN bound capture, distinguish native/supervisor outcomes and allow completion or replacement only with required termination or non-writing proof
#### Scenario: Transport/publisher rejection
- WHEN a sink is an alias, symlink, non-regular or pre-existing destination, or publication is handed invalid or over-limit buffers
- THEN fail closed without altering another file or publishing admissible success

### Requirement: Sealed candidate receipt rejection
Identity/schema failures SHALL seal structured `receipt-invalid` with packet ID and retained captures. Offline verification SHALL reproduce rejection from retained evidence.
#### Scenario: SHA mismatch after reads
- WHEN a candidate packet has full successful read coverage and a native result but its receipt repeats a different SHA
- THEN seal rejection with offending packet ID, retain report/raw capture and stop further packets
- AND replay rejection against identical request/export without reconstruction exceptions or candidate admission

### Requirement: Verified planning-path relocation for record-only closure
Preparation and offline replay SHALL recognize verified record-only archive moves of exact change and preserve frozen raw plan identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- WHEN record-only closure moves all tracked active planning, including admitted custom schema artifacts, to one canonical dated archive path for that identity with unchanged bytes/modes
- THEN `--prepare`, `--check`, `--mode candidate` and `--verify` use the moved inventory, actual closure diff and exact SHA
- AND archived tasks may retain reviewed ticks under existing normalization; relocation preserves bytes
#### Scenario: Ambiguous or changed archive
- WHEN move changes planning bytes/modes, omits/adds inputs, mixes active/archive copies, is ambiguous, uses unsafe paths or includes out-of-scope source/current-spec edits
- THEN fail before launch; never substitute change, predecessor, digest or candidate

### Requirement: Offline review packet feasibility
Verify trusted launch settings and packet feasibility offline before exposure. Whole-file reads SHALL fit any native turn cap with reserve; packets SHALL fit time/evidence bounds.
#### Scenario: Packet boundary
- WHEN a whole-file audit is required and the CLI exposes a native turn cap
- THEN admit within cap including reserve; retain pinned ten-turn reserve
#### Scenario: Invalid budget or size
- WHEN limits or the independently pinned settings are missing, differ, or cannot accommodate a packet
- THEN name offending packet/bound before provider exposure; drop no required inputs

### Requirement: Trusted host binding before paid automatic exposure
Verify external host config SHA-256 and durable reservation for exact phase, input and effective settings before billing. Cost bound SHALL cover all sessions/probes. Other runs need applicable separate authority.
#### Scenario: Missing launch binding
- WHEN the trusted host input or reservation is absent, mismatched, stale or redeemed
- THEN refuse provider contact, retain authority mode and exclude host settings/accounting from packets

### Requirement: Packet-scoped acceptance and finding paths
Bind acceptance to approved packet files. Prompts SHALL require canonical repo-relative assigned-path citations. Warn on out-of-packet notes and continue. They SHALL NOT support in-scope findings or zero-waiver acceptance.
#### Scenario: Correction context
- WHEN a multi-packet run includes file-specific correction criteria
- THEN offline admission binds file criteria to their packet and keeps common outcome criteria across packets
#### Scenario: Unassigned finding path
- WHEN a reviewer cites an unrelated path or path assigned to another packet
- THEN warn without aborting eligible packets; unsupported citations need evidenced resolution before acceptance
#### Scenario: Open cross-packet finding
- WHEN packet A reports a potential defect in a file assigned to packet B and packet B completes without resolving it
- THEN continue packet B, retain the finding and keep the aggregate non-accepting; acknowledgement alone does not close it.
- AND require verified fix plus independent review bound to supported evidence, or independent evidenced and reasoned unfounded disposition
#### Scenario: Invalid citation
- WHEN a citation uses an absolute path, traversal alias, or malformed receipt identity
- THEN admit neither finding nor evidence; enforce applicable integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics
Paid review SHALL reserve durable budget before launch and retain qualified host concurrency bounds, optional `interPacketDelayMs` and private sanitized diagnostics.
#### Scenario: Serial pacing
- WHEN concurrency is omitted or set to 1
- THEN run serially; pace next eligible start after settlement; no single-packet delay
#### Scenario: Pinned concurrency
- WHEN an authorized review has multiple packets
- THEN pace starts within deadlines/reservations, cap concurrency and bind results to packet regardless of completion order
- AND on failure/cancellation, stop launches, settle siblings, exclude sensitive diagnostics from exports and bar partial acceptance. Separately admitted exact retries may reuse valid evidence below
#### Scenario: Invalid config/isolation
- WHEN launch settings exceed the permitted range or packet isolation cannot be proved
- THEN refuse unproved config; independently admitted serial runs use matching settings
#### Scenario: Upstream refusal
- WHEN the CLI exposes rate-limit, overload or authentication refusal
- THEN retain bounded failure class; exclude raw headers, bodies and credentials

### Requirement: Bounded reviewer timeout configuration
Each invocation SHALL bound wall time and verify tree settlement. Reviewer `timeoutMs` defaults to 300000, caps at 600000, and yields to tighter deadlines.
#### Scenario: Timeout bounds
- WHEN setup or runtime sees the default, an explicit 600000 value, or a value above the ceiling
- THEN keep default and tighter valid pins; admit 600000 within enclosing limits; reject higher
#### Scenario: Surviving descendants
- WHEN the deadline expires, the worker stops, or its leader exits with children
- THEN settle original tree, recheck worktree and retain bounded outcome; unproved settlement bars acceptance or replacement

### Requirement: Direct CLI reviewer sessions
The default independent Reviewer SHALL use fresh noninteractive installed CLI sessions with normal host auth on Linux, Windows and macOS, with a trusted adapter and manifest-verified disposable packet workspace outside the repo.
#### Scenario: CLI dispatch
- WHEN authorized review selects `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy` with supported host settings
- THEN map approved model and supported reasoning effort to one fresh read-only session per packet. Exclude prior state, live checkout inputs, auth clones and relays
- AND unknown settings, unavailable invocation or mismatched session block selected route; no client/model fallback
#### Scenario: Worktree readback
- WHEN a reviewer starts against a verified copy of its assigned export members
- THEN capture real worktree HEAD and full Git status before launch and after settlement; compare relevant tracked, staged and untracked state to preflight
- AND reject drift, missing observations, changed export originals or incomplete postflight on any outcome; keep diagnostics and operator files

### Requirement: Strict offline review receipt replay
Publish independently verifiable request/output evidence. Offline `--verify` SHALL check one framed receipt per assigned packet, including identity, content and disposition under integrated-parent proof (default whole-file).
#### Scenario: Complete receipt
- WHEN a settled fresh session ends with one valid five-line block between `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT` with consistent verdict/findings
- THEN allow preceding prose and verify exact candidate SHA or full raw plan identity, packet paths/digests, session, claimed coverage and finding paths against independent expectation and sealed evidence
- AND only supported, paired structured Read events reconstructing all assigned bytes prove whole-file coverage. Receipt alone passes only under verified integrated-parent receipt-only policy with zero unresolved findings/waivers. Standalone grants keep whole-file default.
#### Scenario: Adverse output
- WHEN frame is absent, repeated, malformed, truncated, ambiguous or stale, text follows the end marker, or receipt has unsafe paths or inconsistent verdict/findings
- THEN reject offline without network/profile access. Also reject drift, unverified settlement, dirty postflight, missing packets or unproved coverage. In versioned candidate replay, warn on canonical unassigned citations as unresolved.

### Requirement: Integrated review proof level selection
Receipt-only SHALL be selected explicitly by verified integrated plan parent. Default to whole-file evidence; frozen reviews SHALL keep pinned interpretation.
#### Scenario: Receipt-only admission
- WHEN original integrated parent selects Level 1 (`receipt-only`) and pinned reviewer supplies fresh verified receipts for every assigned packet
- THEN approach, candidate, finish and closure accept Level 1 only when identity, integrity, gates, authority and zero-waiver checks pass
- AND configured supported Direct-CLI adapters are eligible at this level subject to exact native runtime and host qualification.
#### Scenario: Standalone replay
- WHEN a standalone versioned candidate uses an exact single-run grant
- THEN replay verifies default whole-file proof against independent expectation, retained status, complete receipts and structured reads
#### Scenario: Whole-file proof
- WHEN verified parent selects Level 2 (`whole-file-read`) or follows original strict Direct-CLI default
- THEN acceptance requires paired structured reads matching every assigned byte; a receipt alone cannot pass
- AND reject detectably unsupported clients/settings before exposure; replay and recovery retain proof level
#### Scenario: Invalid proof selection
- WHEN level is unknown, duplicate, unverified, inconsistent across inputs or introduced only by candidate, caller or host config
- THEN refuse weaker proof and block admission on inconsistent or invalid inputs
- AND evidence sealed under an earlier verifier is replayed with that original policy, schema and pin.

### Requirement: Review proof provenance through protected finish
Newly governed plans SHALL carry the original-parent proof level backed by sealed review in verified status, finish readiness and closeout `evidence/receipt.json`.
#### Scenario: Proof provenance
- WHEN a review is accepted for exact approved identity at either level
- THEN record `proofLevel` as `receipt-only` or `whole-file-read` and retain the reviewed identity, seal and decision references
- AND task-only/eligible PR-fix lineage preserves reviewed SHA, exact final HEAD, ancestry/gate proofs and required review levels; closure keeps its own exact review
#### Scenario: Unsupported provenance
- WHEN proof level is missing for a newly governed record, altered, weaker than policy, or inconsistent with sealed review, finish or closeout evidence
- THEN admission or replay fails closed. Complete receipt-only review under Level 1 never claims whole-file evidence or waives findings.

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude, Codex and Pi SHALL use approved normal host auth. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Exclude auth paths, credentials and private config from exports/output. Credential-free metadata checks and independent runtime-control binding SHALL persist.
#### Scenario: Host profile
- WHEN a supported pinned client has an approved host login without a provider API key in the shell
- THEN use native home or supported auth location with fresh sessions; preserve read-only, ambient tooling, workspace and settlement controls
- AND Claude Level 2 OAuth invocation excludes ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and still requires structured whole-file reads
#### Scenario: Auth and role boundaries
- WHEN a qualified Grok Level 1 route selects explicit-key authentication
- THEN allow XAI_API_KEY with required controls and bounded disposable profile. Exclude arbitrary inherited config. Other clients retain required disposable profiles and approved auth. Hermes/hermes-dev remain ineligible for Direct-CLI review/probes.

### Requirement: Actionable private native-output diagnostics
Direct-CLI SHALL retain a secret-free enum reason on native sanitization failure and provide clear strict-framing instructions.
#### Scenario: Native diagnostics
- WHEN startup inventory, host path redaction, read coverage or stream schema verification rejects native output
- THEN sealed launch and diagnostics name the reason class without raw output, secrets, unvalidated labels or private paths
- AND allow benign prose before `BEGIN_REVIEW_RECEIPT`, require one final five-line receipt and reject bad frames or text after `END_REVIEW_RECEIPT`

### Requirement: Separately authorized reviewer smoke probe
Offer credential-free and opt-in live probes for pinned Claude and eligible Level 1 Grok, Codex and Pi. Live probes SHALL use one tiny synthetic one-file packet and one fresh supervised run, settling within 30 s of startup.
#### Scenario: Pinned client probe
- WHEN a pinned runtime provides native cost controls and the operator separately authorizes exact proof level and one bounded probe
- THEN reserve applicable spend, apply native caps and seal complete scoped compatibility or classified refusal
#### Scenario: Probe without dollar cap
- WHEN a pinned runtime lacks a native dollar cap
- THEN require distinct exact single-run authority and verified bounded entitlement or enforced provider cap, plus same deadline and containment
- AND identify controls and reject unsafe bounds, unsettled processes, unexpected tools and reused authority. A probe grants no other run or qualification and substitutes for no review or finish.

### Requirement: Targeted pull-request fix after an accepted checkbox-only child
Protected finish SHALL admit one PR-fix commit touching 1–3 approved files after the verified checkbox-only child of a zero-waiver reviewed commit. Preserve all three exact SHAs, separate gates and original check-run provenance through finish, integration and replay.
#### Scenario: Exact fix parent
- WHEN verified accepted child is sole fix parent; complete declaration, changed and impacted postimages fit one targeted packet
- THEN one fresh independent zero-waiver delta review may cover exact fix vs child; full review keeps original scope and SHA
- AND verify checkbox edge under accepted task authority, check gates independently on all three SHAs and bind original GitHub checks to child
#### Scenario: Invalid lineage
- WHEN task/mode edit is ineligible; parent, original check, gate, session or scope differs; needed postimage is missing/changed; packet is too large; or findings/waivers remain
- THEN deny targeted finish; a replacement requires separately admitted full review of the actual candidate.

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps
Offline replay SHALL preserve charter-v1 readiness for admitted declared deferrals and containment limits and block real coverage gaps/open in-scope ledger items.
#### Scenario: Declared limitations
- WHEN approach review is complete with zero findings, only valid charter-bound deferrals/containment limits, no open in-scope items and selected proof
- THEN replay keeps admitted freeze readiness and records limitations
#### Scenario: Unresolved coverage
- WHEN an approach receipt contains a packet-gap or another real coverage gap, or an in-scope ledger item remains open
- THEN replay cannot return freeze-ready.
#### Scenario: Candidate coverage
- WHEN a candidate review has any coverage limitation or fails its bound identity, receipt framing or selected proof requirements
- THEN the candidate cannot satisfy existing zero-waiver acceptance gate.

### Requirement: Exact packet receipt retry
Independently admitted receipt-framing-only retries SHALL retain valid packets from same review without admitting incomplete coverage.
#### Scenario: Framing retry
- WHEN retained packets have valid seals, failed packet is receipt-invalid only and all original processes settled
- THEN a fresh isolated session may retry on a new reservation bound to unchanged export SHA-256, HEAD, config SHA-256, assignment and original review ID
- AND verify original/replacement packets, complete zero-waiver coverage, integrity and settlement offline before acceptance
#### Scenario: Unsafe reuse
- WHEN identity, scope, config, bytes, settlement or classification differs/is uncertain, or other findings remain open
- THEN refuse partial reuse; require full independently admitted review

### Requirement: Local fix-cycle delta review
Reviewer SHALL admit local fix review only with verified reviewed parent, complete bounded packet, exact lineage and zero waivers.
#### Scenario: Eligible correction
- WHEN direct child edits ≤3 files for 1–2 low findings from retained independent parent review, and full declaration, impacted postimages and fix fit one packet
- THEN fresh independent review covers exact child vs parent; replay verifies parent review, dispositions, full coverage and zero open findings/waivers
- AND exact-child gates remain required and original parent review identity is retained
#### Scenario: Ineligible correction
- WHEN lineage, severity, scope, completeness or proof is uncertain, or the fix introduces an uncovered change
- THEN refuse delta review; require independent full review of exact child

### Requirement: Qualified review concurrency
Higher concurrency SHALL require separate qualification of pinned host, rate limits, containment and reservations for that value.
#### Scenario: Select concurrency
- WHEN a config selects a value from three through five
- THEN require exact qualified host, bounded reservations and process isolation; otherwise fail or use an independently admitted lower qualified setting

### Requirement: Hash-bound correction receipt
Compact receipts SHALL bind full correction in sealed request/export via canonical JSON SHA-256; terminal identity omits the object.
#### Scenario: Matching correction
- WHEN a compact receipt has exact canonical correction hash and the sealed request and export agree
- THEN offline replay verifies the full before and amended input inventories and accepts only if other receipt and coverage controls pass.
#### Scenario: Invalid correction
- WHEN correction bytes, hash, request, export or required inventories differ, or an unknown or mixed schema appears
- THEN offline replay refuses acceptance; retained legacy receipts remain verifiable under their original schema and rules.

### Requirement: Actual review spend settlement
New token budgets SHALL log run/change usage in the durable ledger and handle missing telemetry conservatively within bounds. Unlimited omits token/USD caps but keeps deterministic loop guards. Frozen USD reviews retain accounting/replay pins.
#### Scenario: Budget preflight
- WHEN the provable upper bound for a run exceeds either remaining token limit
- THEN no packet launches.
#### Scenario: Verified usage
- WHEN a settled run supplies verified input, output and reasoning-token usage
- THEN account for each token once, retain provenance and prevent resettlement.
#### Scenario: Invalid telemetry
- WHEN required telemetry is absent
- THEN hold the conservative reservation against the same change cap across runs, including after circuit-breaker stops; report no measured usage
- WHEN telemetry is malformed or unverified
- THEN fail closed and retain bound until operator disposition.
#### Scenario: Outstanding hold
- WHEN missing telemetry keeps a hold whose sum with a later run's bound exceeds the change token cap
- THEN refuse provider contact until verified settlement or expressly authorized evidenced disposition changes accounting
#### Scenario: Unlimited review
- WHEN a valid unlimited config is explicitly selected
- THEN omit token/USD caps, enforce finite packet or round limits and retain exact review evidence
#### Scenario: Standalone and legacy
- WHEN an operator explicitly authorizes a standalone review without an OpenSpec parent
- THEN bind versioned token/unlimited budget, caps, exact request, host and durable ledger to admission; reject malformed/unbound config
- WHEN replaying an existing standalone USD grant
- THEN verify it under its original pinned schema and authority without conversion or reset.

### Requirement: Bounded automatic review recovery
Adopted low-touch SHALL separately count bounded automatic framing/transport retries and deterministic Cycle-1 resets, retaining spend, identity, settlement and authority limits.
#### Scenario: Eligible recovery
- WHEN a settled run has classified invalid receipt, timeout or transport failure; or Cycle-1 baseline reset clears correction on identical validated plan bytes
- THEN consume automatic allowance and fresh worst-case reservation before launch without permanently consuming operator review count
#### Scenario: Unsafe recovery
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
#### Scenario: Detached clone
- WHEN automatic detached workspace preparation is requested
- THEN it verifies a clean detached clone and workspace separation before review exposure
#### Scenario: Superseded clone
- WHEN an identified superseded detached clone is eligible for retirement on same filesystem
- THEN rename into private mode-0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine without deleting contents
#### Scenario: Unsafe quarantine
- WHEN safe separation, ownership or same-filesystem rename is unproved
- THEN stop without deleting or replacing the workspace

### Requirement: Orca worker interaction qualification
The worker workflow SHALL preserve qualified Direct-CLI from Orca. Advertise Orca same-session workers only with independent process, session ID, read-only and interaction proof.
#### Scenario: Unqualified Orca
- WHEN an Orca environment appears without matching worker interaction qualification
- THEN retain explicitly selected qualified Direct-CLI; infer no fallback or interaction from env
#### Scenario: Qualified interaction
- WHEN an Orca worker interaction route is separately qualified for exact host and session boundary
- THEN it may be selected only under its existing role, authority and sandbox restrictions

### Requirement: Settle the original macOS reviewer under the hard no-fork limit
macOS supervisor SHALL prove process creation impossible before admitting the executable and set the hard limit before exec. Settle original child and both pipes within retained time/resource caps.
#### Scenario: No-fork exit
- WHEN original unprivileged reviewer exits while Darwin group signaling reports an ambiguous permission observation
- THEN use owned child exit and capture-pipe settlement to determine completion
- AND it does not signal a numerically matching group on the no-fork route.
#### Scenario: No-fork timeout/cancel
- WHEN original child has not settled at a declared stop
- THEN terminate only the still-owned child, retain outcome and report settlement only after reaping and complete capture
#### Scenario: Unproved containment/settlement
- WHEN the process-creation denial probe or hard limit fails, original child cannot be reaped, or its capture pipes remain unsettled
- THEN refuse review or leave it incomplete
- AND permission errors cannot prove group absence where descendants are possible

### Requirement: AgY native-home review authentication
Direct-CLI SHALL support approved private AgY `native-home` at receipt-only level and its offline/authorized live probes.
#### Scenario: Native home
- WHEN an `agy` host pins `authentication.mode` to `native-home` with an approved private home
- THEN use that home without `GEMINI_API_KEY` or `modelProvider: gemini`; exclude it from exports
#### Scenario: API key
- WHEN a disposable API-key binding is selected
- THEN retain existing Gemini provider/key requirements

### Requirement: Pinned bounded reviewer fallback
Reviewer SHALL allow optional pinned fallback; verify receipts against pinned model that ran each packet and enforce original grant/ledger.
#### Scenario: Eligible upstream failure
- WHEN pinned `agy` primary `claude-opus-5-5-medium` fails with verified upstream overload, rate limiting or model unavailability
- THEN retry may use pinned `gemini-4-carbon-medium` within original reservation/packet bounds
#### Scenario: Ineligible fallback
- WHEN a receipt names neither pinned model, or a failure is not an eligible upstream failure
- THEN refuse fallback or receipt acceptance

### Requirement: Approach containment limitation classification
Charter review SHALL classify a read-only reviewer's inability to run shell or rehash external files as a declared containment limit, not a packet gap.
#### Scenario: Read-only sandbox
- WHEN a reviewer cannot execute a shell or access an external file due to its declared read-only sandbox
- THEN record the matching containment boundary without packet repair
#### Scenario: Missing input
- WHEN a required exported input is actually absent
- THEN follow existing packet-gap procedure

### Requirement: Review convergence circuit breaker
New budgets SHALL require finite packet or round guards. The default round guard SHALL stop after two rounds and recommend a cross-family second opinion or operator Decision Card.
#### Scenario: Non-convergence
- WHEN configured guard is reached with unresolved findings
- THEN pause automatic review; show remaining findings and decision options
#### Scenario: Invalid guard
- WHEN a budget mode, token bound or required guard is malformed, missing or unsupported
- THEN refuse admission before provider contact.

### Requirement: Offline review admission authoring
One offline CLI command SHALL bind retained expectation, host and ledger with existing runtime/ledger identities, write private admission and immediately run normal offline verification.
#### Scenario: Valid admission
- WHEN valid schema-2 token limits include positive overhead and all retained inputs match
- THEN write mode-0600 `admission.json`; report same offline check as separate admissions
#### Scenario: Invalid inputs
- WHEN a budget, runtime, ledger identity or custody condition is invalid or mismatched
- THEN fail closed without granting or launching review

### Requirement: Bounded whole-file review export
Reviewer SHALL support whole files ≤131,072 bytes in Direct-CLI preparation/replay. Seal all bytes; keep path/secret scans, exact candidate custody and independent aggregate export, packet, feasibility and reply bounds.
#### Scenario: Files above 64 KiB
- WHEN eligible Direct-CLI candidate changes the workflow guide and Direct-CLI review tests with exact postimages >65,536 and ≤131,072 bytes
- THEN prepare and replay sealed bytes/hashes against both full postimages
#### Scenario: Inclusive boundary
- WHEN preparation encounters an otherwise admissible whole file of 131,072 bytes
- THEN seal the whole file
#### Scenario: First excess byte
- WHEN a whole file is 131,073 bytes
- THEN fail before reviewer exposure
#### Scenario: Independent guards
- WHEN a whole file within the new bound fails path, secret, aggregate, packet feasibility or custody checks
- THEN reject before reviewer exposure

### Requirement: Bounded cumulative review packet allowance
Enforce cumulative packets per change ledger separately from export, token, review and round bounds. Signed extensions SHALL bind exact verified integrated policy for plan/ledger, base caps and integrated ceiling.
#### Scenario: Default multi-packet rounds
- WHEN integrated delivery creates a fresh ledger with shipped prospective settings and reserves one charter packet and candidate rounds of five and six
- THEN admit all three reservations without packet overrides/extensions, preserving other caps
#### Scenario: Signed extension
- GIVEN the change has exhausted only its base cumulative packet allowance
- WHEN a valid signed extension raises that allowance within governing integrated ceiling
- THEN reserve new packets on same ledger without resetting reservations
- AND deny beyond extension; replay grants no capacity
#### Scenario: Invalid extension
- WHEN a packet extension is over ceiling, stale, replayed, unsigned, modified, or bound to another plan or ledger
- THEN reject without adding packet authority
#### Scenario: Different policy
- WHEN a correctly signed packet extension identifies a different policy revision with identical base caps and integrated ceiling
- THEN reject before ledger allowance changes

### Requirement: Resolved identity for cross-shell admission
Admission SHALL bind trusted resolved tools and applicable config/runtime roots, retaining offline replay of existing evidence.
#### Scenario: Equivalent shells
- WHEN preparation and admission shells order PATH differently and resolve same applicable trusted tools and roots
- THEN PATH order alone cannot block admission
#### Scenario: Environment drift
- WHEN resolved tooling, config, or runtime identity changes
- THEN fail closed on mismatched admission

### Requirement: Static-only AgY delta review
Qualified static AgY delta review SHALL deny command tools effectively, enforce read-only containment and settle original process.
#### Scenario: Command attempt
- WHEN a qualified static-only AgY reviewer attempts a shell probe or test execution
- THEN deny the request; start no command
#### Scenario: Unproved denial
- WHEN the installed client or effective settings cannot prove required command denial
- THEN the route remains unavailable

### Requirement: Verified bounded Git object reads for review exports
Direct-CLI preparation/replay SHALL use bounded, verified Git reads. Preserve export bytes, revision/lineage checks and custody. Verify batch object ID, type, size, content and framing. Scope immutable reuse to invocation, verified repo/store, format and exact revision/tree. Recheck mutable repo/filesystem state.
#### Scenario: Cross-host equivalence
- WHEN preparation and offline replay read an admissible pinned candidate, including its plan, patch, preimages, postimages and fix evidence
- THEN batching/reuse preserve individual verified reads' bytes, packet membership, hashes and replay
#### Scenario: Invalid Git output
- WHEN a batch reports a missing, wrong-type or oversized object, or supplies mismatched, reordered, truncated, corrupt or trailing data
- THEN fail before reviewer exposure; no alternative read admits the failed result
#### Scenario: Mutable state
- WHEN a repeated prepare or replay encounters changed repo topology, replace refs, grafts, alternates, attributes, index or sealed files
- THEN recheck safety/custody, reject forbidden topology and recompute attribute-sensitive diff bytes if reuse is unproved

### Requirement: Reviewer package headroom

The reviewer package SHALL ship at most 42 files and each script SHALL be smaller than 46,000 bytes. Keep preflight at or below 45,000 bytes and skill guidance at or below 5,800 characters.

#### Scenario: Package inventory

- **WHEN** packaging the reviewer
- **THEN** the skill and bundle retain all public CLI entrypoints
- **AND** the shared delivery modules remain byte-identical

### Requirement: Windows reviewer launch paths

The worktree launcher and native supervisor SHALL share Windows path handling for working directories and client executables.

#### Scenario: Select a Windows working directory

- **WHEN** a reviewer is launched with a Windows working directory
- **THEN** a directory below 259 characters stays plain
- **AND** a longer drive or UNC path uses its extended-length form

#### Scenario: Preserve a Windows batch executable

- **WHEN** a Windows reviewer executable ends in a CMD or BAT extension with optional trailing periods or whitespace
- **THEN** the launch passes the plain executable path with its original spelling
