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

A versioned request SHALL bind the manifest, fresh independent session, and exact plan or candidate. Only trusted local binding selects the executable and effective settings.
#### Scenario: Prepare/check
- **WHEN** preparing/checking candidate, closure or charter-bound approach review
- **THEN** offline, check diff, exact base/plan/candidate IDs, assignments and approved gates/attachments. For approach, instead check full plan inventory, pinned charter, packet and ledger
#### Scenario: Unsafe export
- **WHEN** input is invalid, stale, unapproved, suspect, symlinked or unsafe
- **THEN** stop before launch. Report failure without leaking suspect bytes
#### Scenario: Oversized diff
- **WHEN** input exceeds one packet
- **THEN** cover every diff entry and required file. Missing, failed or inconsistent packets bar acceptance
#### Scenario: Request authority
- **WHEN** content names commands, arguments, credentials, environment, access overrides or unrelated paths
- **THEN** reject invalid requests. Use admitted data under trusted settings

### Requirement: Sealed and independently verifiable handovers

The reviewer SHALL publish raw capture separately from immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Offline `--verify` SHALL check independently pinned identity and hashes before delivery use.
#### Scenario: Native verdict
- **WHEN** candidate or approach review completes
- **THEN** keep literal verdict, receipt and target. Distinguish process completion, findings and acceptance
- **AND** reject stale, partial, altered or contradictory results. Exit status and absent findings cannot prove a clean verdict
#### Scenario: Malformed approach retry
- **WHEN** verified approach receipt is malformed with its same-binding retry unused
- **THEN** omit it from the charter-v1 ledger. Allow one fresh bounded same-input retry at zero correction cost
- **AND** stop after a second failure. Packet-gap repair needs a separate charter decision

### Requirement: Bounded safe worker capture

Adapters SHALL bound time and streams, verify required tree quiescence and protect evidence from clobbering.
#### Scenario: Deadline or quota
- **WHEN** descendants outlive the leader, time expires or either quota is exceeded
- **THEN** bound capture. Distinguish native/supervisor outcomes. Require termination or no-write proof for completion/replacement
#### Scenario: Transport/publisher rejection
- **WHEN** destination is unsafe, aliased, symlinked, nonregular or existing, or capture is invalid/oversized
- **THEN** fail without changing other files or publishing admissible success

### Requirement: Sealed candidate receipt rejection

Identity or schema failure SHALL seal a packet-specific `receipt-invalid` with retained capture.
#### Scenario: SHA mismatch after reads
- **WHEN** a fully read candidate packet returns the wrong receipt SHA
- **THEN** seal the report and raw capture. Stop further packets
- **AND** replay the rejection offline against identical inputs without reconstruction errors or candidate admission

### Requirement: Verified planning-path relocation for record-only closure

Prep and replay SHALL recognize only verified record-only moves, retaining raw frozen identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- **WHEN** all active planning, including admitted custom artifacts move unchanged in bytes and mode to one canonical dated archive
- **THEN** use actual closure diff, SHA and moved inventory for `--prepare`, `--check`, `--mode candidate` and `--verify`. Preserve reviewed-task normalization
#### Scenario: Ambiguous or changed archive
- **WHEN** move is ambiguous, unsafe, changes/mixes planning, adds/omits inputs or includes out-of-scope source/spec edits
- **THEN** stop before launch. Keep original identity, predecessor, digest and candidate

### Requirement: Offline review packet feasibility

Before exposure, the reviewer SHALL verify trusted settings and packet feasibility offline against native turn, time and evidence bounds.
#### Scenario: Packet boundary
- **WHEN** whole-file audit has a native turn cap
- **THEN** fit the audit and pinned ten-turn reserve
#### Scenario: Invalid budget or size
- **WHEN** independent pins are missing, mismatched or too small
- **THEN** report packet and bound. Keep inputs. Avoid provider contact

### Requirement: Trusted host binding before paid automatic exposure

Before billing, verify the external host config SHA-256 and durable reservation for the exact phase, input and effective settings. The bound SHALL cover every session and probe. Other runs need applicable separate authority.
#### Scenario: Missing launch binding
- **WHEN** host pin or reservation is missing, mismatched, stale or redeemed
- **THEN** deny provider contact, retain authority mode and omit settings/accounting from packets

### Requirement: Packet-scoped acceptance and finding paths

Prompts SHALL bind file criteria and canonical repo-relative citations to assigned packets. Out-of-packet notes warn without qualifying as in-scope findings or supporting zero-waiver acceptance.
#### Scenario: Correction context
- **WHEN** file-specific correction criteria span packets
- **THEN** verify assignment offline. Keep common criteria in all packets
#### Scenario: Unassigned finding path
- **WHEN** path is unrelated or assigned elsewhere
- **THEN** warn, continue eligible packets and require evidenced resolution before acceptance
#### Scenario: Open cross-packet finding
- **WHEN** packet A flags a file assigned to B and B leaves it open
- **THEN** finish eligible packets. Accept only with an independently verified fix or independent evidence and rationale for an unfounded disposition
#### Scenario: Invalid citation
- **WHEN** path is absolute or aliased by traversal, or receipt identity is malformed
- **THEN** reject finding and evidence under existing integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics

Paid review SHALL reserve budget durably before launch and retain qualified concurrency, optional `interPacketDelayMs` and private sanitized diagnostics.
#### Scenario: Serial pacing
- **WHEN** concurrency is unset or 1
- **THEN** pace after settlement. Skip single-packet delay
#### Scenario: Pinned concurrency
- **WHEN** several authorized packets run
- **THEN** pace starts within deadlines/reservations, cap concurrency and bind results to packets
- **AND** on failure/cancellation, stop launches, settle siblings, protect diagnostics and deny partial acceptance. Readmit exact retries separately
#### Scenario: Invalid config/isolation
- **WHEN** settings exceed their bounds or isolation is unproved
- **THEN** deny launch. Separately admitted serial runs must match settings
#### Scenario: Upstream refusal
- **WHEN** CLI reports rate limiting, overload or auth refusal
- **THEN** retain only the bounded class. Omit raw bodies, headers and credentials

### Requirement: Bounded reviewer timeout configuration

Each invocation SHALL bound wall time and prove tree settlement. `timeoutMs` defaults to 300000, caps at 600000 and yields to tighter deadlines.
#### Scenario: Timeout bounds
- **WHEN** setup or runtime checks a timeout
- **THEN** accept default and valid pins ≤600000 within enclosing limits and reject higher values
#### Scenario: Surviving descendants
- **WHEN** review stops, expires or leaves descendants after leader exit
- **THEN** settle original tree and recheck worktree. Retain outcome. Unproved settlement bars acceptance/replacement

### Requirement: Direct CLI reviewer sessions

Independent review SHALL default to fresh noninteractive installed CLI sessions on Linux, Windows and macOS, with normal host auth, a trusted adapter and a manifest-verified disposable packet workspace outside the repo.
#### Scenario: CLI dispatch
- **WHEN** authorized settings select `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy`
- **THEN** map model and supported effort to fresh read-only per-packet sessions without prior state, live inputs, auth clones or relays
- **AND** deny unknown settings, unavailable invocation or session mismatch without fallback
#### Scenario: Worktree readback
- **WHEN** launching with verified assigned export copies
- **THEN** capture actual HEAD and full Git status before launch and after settlement. Check tracked/staged/untracked state against preflight
- **AND** reject drift, lost observations, export changes or incomplete postflight. Retain diagnostics and operator files

### Requirement: Strict offline review receipt replay

Offline `--verify` SHALL verify one sealed receipt per assigned packet against independently pinned identity, content, disposition and integrated-parent proof. Default to whole-file.
#### Scenario: Complete receipt
- **WHEN** a fresh settled session ends with one valid five-line `BEGIN_REVIEW_RECEIPT`/`END_REVIEW_RECEIPT` frame
- **THEN** allow prior prose. Check exact candidate/raw plan identity, packet paths/digests, session, coverage and findings
- **AND** whole-file needs paired structured reads of all assigned bytes. Standalone uses whole-file. Receipt-only needs verified integrated policy and no open findings/waivers
#### Scenario: Adverse output
- **WHEN** frame is missing, repeated, malformed, truncated, ambiguous, stale or nonfinal, or has unsafe paths or inconsistent verdict/findings
- **THEN** reject without network or profile access. Reject drift, unproved settlement/coverage, dirty postflight and missing packets. Versioned candidate replay flags canonical unassigned citations as unresolved

### Requirement: Integrated review proof level selection

Receipt-only SHALL require explicit selection by the verified integrated parent. Default to whole-file and keep frozen proof interpretation.
#### Scenario: Receipt-only admission
- **WHEN** original parent selects Level 1 (`receipt-only`) and fresh verified receipts cover all packets
- **THEN** verify identity, integrity, gates, authority and zero waivers before approach/candidate/finish/closure. Require exact native runtime and host qualification for supported adapters
#### Scenario: Standalone replay
- **WHEN** an exact single-run grant covers a standalone versioned candidate
- **THEN** check whole-file proof against independent expectation, retained status, complete receipts and structured reads
#### Scenario: Whole-file proof
- **WHEN** verified parent selects Level 2 (`whole-file-read`) or the original strict default
- **THEN** require paired reads matching assigned bytes. Reject detectably unsupported launches. Keep proof in replay/recovery
#### Scenario: Invalid proof selection
- **WHEN** proof is unknown, duplicate, unverified, inconsistent or selected only by candidate/caller/host config
- **THEN** deny admission; keep proof. Replay legacy evidence with original policy/schema/verifier pin

### Requirement: Review proof provenance through protected finish

Newly governed status, finish readiness and closeout `evidence/receipt.json` SHALL retain sealed original-parent proof.
#### Scenario: Proof provenance
- **WHEN** review accepts exact approved identity
- **THEN** retain `proofLevel` (`receipt-only` or `whole-file-read`), reviewed identity, seal and decision references
- **AND** preserve reviewed SHA, exact final HEAD, ancestry, gates and proof through task-only/eligible PR-fix lineage. Closure keeps its own exact review
#### Scenario: Unsupported provenance
- **WHEN** governed proof is missing, altered, weaker or inconsistent with retained evidence
- **THEN** deny admission/replay. Level 1 claims no whole-file evidence and waives no findings

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude, Codex and Pi SHALL use approved normal host auth. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Exclude auth paths, credentials and private config from exports/output. Credential-free metadata checks and independent runtime-control binding SHALL persist.
#### Scenario: Host profile
- **WHEN** supported pinned client has approved host login without a shell API key
- **THEN** use native home or supported auth location for fresh sessions and retain read-only, ambient tooling, workspace and settlement controls
- **AND** Claude Level 2 OAuth excludes ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and requires structured whole-file reads
#### Scenario: Auth and role boundaries
- **WHEN** qualified Grok Level 1 uses explicit-key auth
- **THEN** allow XAI_API_KEY with required controls and bounded disposable profile. Exclude arbitrary config. Keep other clients' required disposable profiles and approved auth. Hermes/hermes-dev remain ineligible.

### Requirement: Actionable private native-output diagnostics
Direct-CLI SHALL retain a secret-free enum reason on native sanitization failure and provide clear strict-framing instructions.
#### Scenario: Native diagnostics
- **WHEN** startup inventory, host-path redaction, read coverage or stream schema rejects native output
- **THEN** seal the reason class without raw output, secrets, unvalidated labels or private paths
- **AND** allow benign prose before `BEGIN_REVIEW_RECEIPT`. Require one final five-line receipt. Reject bad frames or text after `END_REVIEW_RECEIPT`

### Requirement: Separately authorized reviewer smoke probe
Offer credential-free and opt-in live probes for pinned Claude and eligible Level 1 Grok, Codex and Pi. Live probes SHALL use one tiny synthetic one-file packet and one fresh supervised run, settling within 30 s of startup.
#### Scenario: Pinned client probe
- **WHEN** pinned runtime has native cost controls and separate operator authority covers exact proof level and one bounded probe
- **THEN** reserve spend, apply native caps and seal scoped compatibility or classified refusal
#### Scenario: Probe without dollar cap
- **WHEN** pinned runtime lacks a native dollar cap
- **THEN** require distinct exact single-run authority and either verified bounded entitlement or enforced provider cap. Keep deadline/containment
- **AND** identify controls. Reject unsafe bounds, unsettled processes, unexpected tools and reused authority. A probe grants no other run or qualification and replaces no review/finish.

### Requirement: Targeted pull-request fix after an accepted checkbox-only child
Protected finish SHALL admit one PR-fix commit touching 1–3 approved files after the verified checkbox-only child of a zero-waiver reviewed commit. Preserve all three exact SHAs, separate gates and original check-run provenance through finish, integration and replay.
#### Scenario: Exact fix parent
- **WHEN** verified accepted child is sole fix parent. Complete declaration and changed/impacted postimages fit one targeted packet
- **THEN** one fresh independent zero-waiver delta review may cover exact fix vs child. Keep original full review scope/SHA
- **AND** verify the checkbox edge under accepted task authority, gate all three SHAs separately and bind original GitHub checks to child
#### Scenario: Invalid lineage
- **WHEN** task/mode edit is ineligible, parent/original check/gate/session/scope differs, required postimage is missing/changed, packet is oversized or findings/waivers remain
- **THEN** deny targeted finish. Require separate admission for full candidate review

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps
Offline replay SHALL preserve charter-v1 readiness for admitted declared deferrals and containment limits and block real coverage gaps/open in-scope ledger items.
#### Scenario: Declared limitations
- **WHEN** approach review has zero findings, only valid charter-bound deferrals/containment limits, no open in-scope items and selected proof
- **THEN** replay keeps readiness and records limitations
#### Scenario: Unresolved coverage
- **WHEN** approach receipt has a packet-gap or other coverage gap, or in-scope item remains open
- **THEN** withhold freeze readiness.
#### Scenario: Candidate coverage
- **WHEN** candidate review has a coverage limit or fails bound identity, framing or selected proof
- **THEN** withhold zero-waiver acceptance.

### Requirement: Exact packet receipt retry
Independently admitted receipt-framing-only retries SHALL retain valid packets from same review without admitting incomplete coverage.
#### Scenario: Framing retry
- **WHEN** retained seals are valid, the failed packet is receipt-invalid only and original processes have settled
- **THEN** allow fresh isolated retry on a new reservation. Keep export SHA-256, HEAD, config SHA-256, assignment and original review ID
- **AND** verify both packet sets, full zero-waiver coverage, integrity and settlement offline before acceptance
#### Scenario: Unsafe reuse
- **WHEN** identity/scope/config/bytes/settlement/classification differs or is uncertain, or other findings remain open
- **THEN** deny reuse and require full independently admitted review

### Requirement: Local fix-cycle delta review
Reviewer SHALL admit local fix review only with verified reviewed parent, complete bounded packet, exact lineage and zero waivers.
#### Scenario: Eligible correction
- **WHEN** direct child changes ≤3 files for 1–2 low findings from retained independent parent review. Full declaration, impacted postimages and fix fit one packet
- **THEN** review exact child vs parent independently in a fresh session. Replay checks parent review, dispositions, coverage and zero open findings/waivers
- **AND** retain exact-child gates and original reviewed identity
#### Scenario: Ineligible correction
- **WHEN** lineage, severity, scope, completeness or proof is uncertain, or fix adds uncovered changes
- **THEN** deny delta review and require independent full exact-child review

### Requirement: Qualified review concurrency
Higher concurrency SHALL require separate qualification of pinned host, rate limits, containment and reservations for that value.
#### Scenario: Select concurrency
- **WHEN** configured concurrency is 3–5
- **THEN** require exact host qualification, bounded reservations and process isolation. Otherwise fail or use an independently admitted lower qualified setting

### Requirement: Hash-bound correction receipt
Compact receipts SHALL bind full correction in sealed request/export via canonical JSON SHA-256; terminal identity omits the object.
#### Scenario: Matching correction
- **WHEN** compact receipt hash exactly matches and sealed request/export agree
- **THEN** verify full before/amended inventories offline and require receipt/coverage checks
#### Scenario: Invalid correction
- **WHEN** correction bytes, hash, request, export or inventories differ, or schema is unknown/mixed
- **THEN** deny acceptance. Keep original schema and rules for legacy replay.

### Requirement: Actual review spend settlement
New token budgets SHALL log run/change usage in the durable ledger and handle missing telemetry conservatively within bounds. Unlimited omits token/USD caps but keeps deterministic loop guards. Frozen USD reviews retain accounting/replay pins.
#### Scenario: Budget preflight
- **WHEN** provable run bound exceeds either remaining token limit
- **THEN** launch no packets
#### Scenario: Verified usage
- **WHEN** settled run proves input, output and reasoning-token usage
- **THEN** count each token once, retain provenance and prevent resettlement.
#### Scenario: Invalid telemetry
- **WHEN** required telemetry is absent
- **THEN** hold the change reservation across runs and circuit-breaker stops. Report no measured usage
- **WHEN** telemetry is malformed or unverified
- **THEN** fail closed. Keep hold until operator disposition.
#### Scenario: Outstanding hold
- **WHEN** missing-telemetry hold plus a later run's bound exceeds change token cap
- **THEN** deny provider contact pending verified settlement or expressly authorized evidenced disposition
#### Scenario: Unlimited review
- **WHEN** valid unlimited config is explicit
- **THEN** omit token/USD caps. Keep finite packet/round limits and exact evidence
#### Scenario: Standalone and legacy
- **WHEN** operator explicitly authorizes standalone review without an OpenSpec parent
- **THEN** bind versioned token/unlimited budget, caps, exact request, host and durable ledger. Reject malformed/unbound config
- **WHEN** replaying an existing standalone USD grant
- **THEN** use original pinned schema and authority without conversion/reset

### Requirement: Bounded automatic review recovery
Adopted low-touch SHALL separately count bounded automatic framing/transport retries and deterministic Cycle-1 resets, retaining spend, identity, settlement and authority limits.
#### Scenario: Eligible recovery
- **WHEN** settled run has classified invalid receipt, timeout or transport failure, or Cycle-1 resets correction on identical validated plan bytes
- **THEN** consume automatic allowance and fresh worst-case reservation before launch. Preserve operator review count
#### Scenario: Unsafe recovery
- **WHEN** allowance/spend is exhausted, identity/validated bytes differ or settlement/classification is unproved
- **THEN** stop recovery. Deny partial acceptance

### Requirement: Review preparation deduplicates attachments
Preparation SHALL omit attachments already in diff/packet inventory and report in `deduplicatedAttachments` without coverage or byte changes.
#### Scenario: Redundant attachment
- **WHEN** candidate packet inventory already contains an attachment
- **THEN** report path and omit duplicate bytes
#### Scenario: Distinct attachment
- **WHEN** candidate packet inventory lacks an attachment
- **THEN** retain it under existing validation and coverage rules

### Requirement: Detached reviewer workspace automation preserves independence
Preparation SHALL offer a clean detached reviewer clone outside target worktree and quarantine superseded clones without recursive deletion.
#### Scenario: Detached clone
- **WHEN** automatic detached preparation is requested
- **THEN** verify a clean detached clone and workspace separation before exposure
#### Scenario: Superseded clone
- **WHEN** an identified superseded clone qualifies for same-filesystem retirement
- **THEN** rename intact into private mode-0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine
#### Scenario: Unsafe quarantine
- **WHEN** safe separation, ownership or same-filesystem rename is unproved
- **THEN** stop without deleting/replacing workspace

### Requirement: Orca worker interaction qualification
The worker workflow SHALL preserve qualified Direct-CLI from Orca. Advertise Orca same-session workers only with independent process, session ID, read-only and interaction proof.
#### Scenario: Unqualified Orca
- **WHEN** Orca environment lacks matching interaction qualification
- **THEN** retain explicitly selected qualified Direct-CLI. Infer no fallback or interaction from env
#### Scenario: Qualified interaction
- **WHEN** Orca interaction is separately qualified for exact host/session
- **THEN** select it only within role, authority and sandbox restrictions

### Requirement: Settle the original macOS reviewer under the hard no-fork limit
macOS supervisor SHALL prove process creation impossible before admitting the executable and set the hard limit before exec. Settle original child and both pipes within retained time/resource caps.
#### Scenario: No-fork exit
- **WHEN** original unprivileged reviewer exits with ambiguous Darwin group signaling permissions
- **THEN** confirm via owned child exit and capture-pipe settlement
- **AND** avoid signaling numerically matching groups on the no-fork route.
#### Scenario: No-fork timeout/cancel
- **WHEN** original child remains unsettled at declared stop
- **THEN** terminate only still-owned child. Retain outcome. Report settlement after reap and full capture
#### Scenario: Unproved containment/settlement
- **WHEN** creation-denial probe/hard limit fails, original child cannot be reaped or its pipes remain unsettled
- **THEN** refuse review or leave it incomplete
- **AND** permission errors do not prove group absence where descendants are possible

### Requirement: AgY native-home review authentication
Direct-CLI SHALL support approved private AgY `native-home` at receipt-only level and its offline/authorized live probes.
#### Scenario: Native home
- **WHEN** `agy` pins `authentication.mode` to approved private `native-home`
- **THEN** use that home without `GEMINI_API_KEY` or `modelProvider: gemini`. Omit home from exports
#### Scenario: API key
- **WHEN** a disposable API-key binding is selected
- **THEN** keep existing Gemini provider/key requirements

### Requirement: Pinned bounded reviewer fallback
Reviewer SHALL allow optional pinned fallback; verify receipts against pinned model that ran each packet and enforce original grant/ledger.
#### Scenario: Eligible upstream failure
- **WHEN** pinned `agy` primary `claude-opus-5-5-medium` has verified overload, rate limiting or model unavailability
- **THEN** retry may use pinned `gemini-4-carbon-medium` within original reservation/packet bounds
#### Scenario: Ineligible fallback
- **WHEN** receipt names neither pinned model or failure is ineligible
- **THEN** deny fallback or receipt acceptance

### Requirement: Approach containment limitation classification
Charter review SHALL classify a read-only reviewer's inability to run shell or rehash external files as a declared containment limit, not a packet gap.
#### Scenario: Read-only sandbox
- **WHEN** declared read-only sandbox prevents shell use or access to an external file
- **THEN** record containment without packet repair
#### Scenario: Missing input
- **WHEN** an exported input is required and absent
- **THEN** use existing packet-gap procedure

### Requirement: Review convergence circuit breaker
New budgets SHALL require finite packet or round guards. The default round guard SHALL stop after two rounds and recommend a cross-family second opinion or operator Decision Card.
#### Scenario: Non-convergence
- **WHEN** configured guard is reached with unresolved findings
- **THEN** pause and show findings and decision options
#### Scenario: Invalid guard
- **WHEN** budget mode, token bound or guard is absent, malformed or unsupported
- **THEN** deny admission before provider contact.

### Requirement: Offline review admission authoring
One offline CLI command SHALL bind retained expectation, host and ledger with existing runtime/ledger identities, write private admission and immediately run normal offline verification.
#### Scenario: Valid admission
- **WHEN** valid schema-2 limits include positive overhead and retained inputs match
- **THEN** write mode-0600 `admission.json` and report ordinary offline verification as separate admissions
#### Scenario: Invalid inputs
- **WHEN** budget, runtime, ledger identity or custody is invalid/mismatched
- **THEN** fail closed before granting or launching review

### Requirement: Bounded whole-file review export
Reviewer SHALL support whole files ≤131,072 bytes in Direct-CLI preparation/replay. Seal all bytes; keep path/secret scans, exact candidate custody and independent aggregate export, packet, feasibility and reply bounds.
#### Scenario: Files above 64 KiB
- **WHEN** eligible Direct-CLI candidate changes the workflow guide and Direct-CLI review tests with exact postimages >65,536 and ≤131,072 bytes
- **THEN** prepare and replay seals for both full postimages
#### Scenario: Inclusive boundary
- **WHEN** an otherwise admissible file is 131,072 bytes
- **THEN** seal all bytes
#### Scenario: First excess byte
- **WHEN** a whole file is 131,073 bytes
- **THEN** fail before exposure
#### Scenario: Independent guards
- **WHEN** an in-bound file fails path, secret, aggregate, packet feasibility or custody checks
- **THEN** reject before exposure

### Requirement: Bounded cumulative review packet allowance
Enforce cumulative packets per change ledger separately from export, token, review and round bounds. Signed extensions SHALL bind exact verified integrated policy for plan/ledger, base caps and integrated ceiling.
#### Scenario: Default multi-packet rounds
- **WHEN** a fresh integrated ledger with shipped defaults reserves one charter packet and candidate rounds of five and six
- **THEN** admit all three without packet overrides/extensions. Preserve other caps
#### Scenario: Signed extension
- GIVEN the change has exhausted only its base cumulative packet allowance
- **WHEN** valid signed extension raises that allowance within integrated ceiling
- **THEN** reserve on same ledger without resetting reservations
- **AND** deny beyond extension. Replay grants no capacity
#### Scenario: Invalid extension
- **WHEN** extension is over ceiling, stale, replayed, unsigned, modified or for another plan/ledger
- **THEN** deny additional packet authority
#### Scenario: Different policy
- **WHEN** correctly signed extension binds a different policy revision with identical base caps and ceiling
- **THEN** reject before changing ledger allowance

### Requirement: Resolved identity for cross-shell admission
Admission SHALL bind trusted resolved tools and applicable config/runtime roots, retaining offline replay of existing evidence.
#### Scenario: Equivalent shells
- **WHEN** preparation and admission PATH orders differ but applicable trusted tools and roots resolve identically
- **THEN** PATH order alone cannot bar admission
#### Scenario: Environment drift
- **WHEN** resolved tools, config or runtime identity changes
- **THEN** fail closed on admission mismatch

### Requirement: Static-only AgY delta review
Qualified static AgY delta review SHALL deny command tools effectively, enforce read-only containment and settle original process.
#### Scenario: Command attempt
- **WHEN** qualified static-only AgY reviewer attempts shell probe or test execution
- **THEN** deny without starting any command
#### Scenario: Unproved denial
- **WHEN** client or effective settings cannot prove required command denial
- **THEN** withhold route

### Requirement: Verified bounded Git object reads for review exports
Direct-CLI preparation/replay SHALL use bounded, verified Git reads. Preserve export bytes, revision/lineage checks and custody. Verify batch object ID, type, size, content and framing. Scope immutable reuse to invocation, verified repo/store, format and exact revision/tree. Recheck mutable repo/filesystem state.
#### Scenario: Cross-host equivalence
- **WHEN** prep/replay read a pinned admissible candidate, including plan, patch, preimages, postimages and fix evidence
- **THEN** batching/reuse preserve individual verified read bytes, packet membership, hashes and replay
#### Scenario: Invalid Git output
- **WHEN** batch has missing/wrong-type/oversized objects or mismatched/reordered/truncated/corrupt/trailing data
- **THEN** fail before exposure. Alternative reads cannot admit the failed result
#### Scenario: Mutable state
- **WHEN** repeat prep/replay sees topology, replace refs, grafts, alternates, attributes, index or sealed files change
- **THEN** recheck safety/custody and reject forbidden topology. Recompute attribute-sensitive diff bytes if reuse is unproved

### Requirement: Reviewer package headroom

The reviewer package SHALL retain space below the distribution limits.
#### Scenario: Package inventory
- **WHEN** packaging the standalone reviewer and its orchestration bundle
- **THEN** the reviewer inventory has at most 42 files against the 50-file distribution cap
- **AND** every script is under 46,000 bytes and at most 41,500 bytes for headroom
- **AND** `SKILL.md` is at most 5,800 characters
- **AND** both packages retain all public CLI entrypoints and byte-identical shared delivery modules

### Requirement: Windows reviewer launch paths

The worktree launcher and native supervisor SHALL share Windows path handling for working directories and client executables.

#### Scenario: Select a Windows working directory

- **WHEN** a reviewer is launched with a Windows working directory
- **THEN** a directory below 259 characters stays plain
- **AND** a longer drive or UNC path uses its extended-length form

#### Scenario: Preserve a Windows batch executable

- **WHEN** a Windows reviewer executable ends in a CMD or BAT extension with optional trailing periods or whitespace
- **THEN** the launch passes the plain executable path with its original spelling
