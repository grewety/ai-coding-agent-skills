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

Versioned requests SHALL bind manifest, fresh independent session and exact plan or candidate. Only trusted local binding selects executable and effective settings.
#### Scenario: Prepare/check
- **WHEN** preparing/checking candidate, closure or charter-bound approach review
- **THEN** offline, check diff, exact base/plan/candidate IDs, assignments and approved gates/attachments. For approach, check full plan inventory, pinned charter, packet and ledger instead
#### Scenario: Unsafe export
- **WHEN** input is invalid, stale, unapproved, suspect, symlinked or unsafe
- **THEN** stop prelaunch. Report failure without leaking suspect bytes
#### Scenario: Oversized diff
- **WHEN** input exceeds one packet
- **THEN** cover every diff entry and required file; missing/failed/inconsistent packets bar acceptance
#### Scenario: Request authority
- **WHEN** content names commands/args/credentials/env/access overrides/unrelated paths
- **THEN** reject invalid requests; use admitted data under trusted settings

### Requirement: Sealed and independently verifiable handovers

Reviewer SHALL publish raw capture apart from immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Before use, offline `--verify` SHALL check independently pinned identity/hashes.
#### Scenario: Native verdict
- **WHEN** candidate/approach review completes
- **THEN** keep literal verdict/receipt/target. Distinguish process completion/findings/acceptance
- **AND** reject stale/partial/altered/contradictory results. Exit status and absent findings cannot prove clean verdict
#### Scenario: Malformed approach retry
- **WHEN** verified approach receipt malformed and same-binding retry unused
- **THEN** omit from charter-v1 ledger; allow one fresh bounded same-input retry at zero correction cost
- **AND** stop after second failure; packet-gap repair needs separate charter decision

### Requirement: Bounded safe worker capture

Adapters SHALL bound time and streams, verify required tree quiescence and protect evidence from clobbering.
#### Scenario: Deadline or quota
- **WHEN** descendants outlive leader, time expires or either quota is exceeded
- **THEN** bound capture; distinguish native/supervisor outcomes; require termination or no-write proof for completion/replacement
#### Scenario: Transport/publisher rejection
- **WHEN** unsafe/aliased/symlinked/nonregular/existing destination or invalid/oversized capture
- **THEN** fail without changing other files or publishing admissible success

### Requirement: Sealed candidate receipt rejection

Identity or schema failure SHALL seal a packet-specific `receipt-invalid` with retained capture.
#### Scenario: SHA mismatch after reads
- **WHEN** fully read candidate packet returns wrong receipt SHA
- **THEN** seal report/raw capture; stop further packets
- **AND** replay rejection offline on identical inputs without reconstruction errors or candidate admission

### Requirement: Verified planning-path relocation for record-only closure

Prep and replay SHALL accept only verified record-only moves, preserving raw frozen identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- **WHEN** all active planning, including admitted custom artifacts, moves byte- and mode-identically to one canonical dated archive
- **THEN** use actual closure diff/SHA/moved inventory for `--prepare`, `--check`, `--mode candidate` and `--verify`. Keep reviewed-task normalization
#### Scenario: Ambiguous or changed archive
- **WHEN** ambiguous/unsafe move, changed/mixed planning, added/omitted inputs or out-of-scope source/spec edits
- **THEN** stop prelaunch. Keep original identity/predecessor/digest/candidate

### Requirement: Offline review packet feasibility

Reviewer SHALL check trusted settings and packet feasibility offline against native turn/time/evidence bounds before exposure.
#### Scenario: Packet boundary
- **WHEN** whole-file audit has native turn cap
- **THEN** fit audit plus pinned ten-turn reserve
#### Scenario: Invalid budget or size
- **WHEN** independent pins missing/mismatched/undersized
- **THEN** report packet and bound. Keep inputs. Avoid provider contact

### Requirement: Trusted host binding before paid automatic exposure

Before billing, verify external host config SHA-256 and exact phase/input/effective settings reservation. This durable bound SHALL cover every session and probe. Other runs need separate applicable authority.
#### Scenario: Missing launch binding
- **WHEN** missing/mismatched/stale/redeemed host pin or reservation
- **THEN** deny provider contact, keep authority mode and omit settings/accounting from packets

### Requirement: Packet-scoped acceptance and finding paths

Prompts SHALL bind file criteria and canonical repo-relative citations to assigned packets. Out-of-packet notes warn without qualifying as in-scope findings or supporting zero-waiver acceptance.
#### Scenario: Correction context
- **WHEN** file-specific correction criteria span packets
- **THEN** check assignment offline. Include common criteria in all packets
#### Scenario: Unassigned finding path
- **WHEN** unrelated or elsewhere-assigned path
- **THEN** warn, continue eligible packets and require evidenced resolution before acceptance
#### Scenario: Open cross-packet finding
- **WHEN** packet A flags B's assigned file and B leaves it open
- **THEN** finish eligible packets. Accept only with an independently verified fix or independent evidence and rationale to dismiss as unfounded
#### Scenario: Invalid citation
- **WHEN** absolute/traversal-aliased path or malformed receipt identity
- **THEN** reject finding/evidence under existing integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics

Paid review SHALL durably reserve budget before launch and retain qualified concurrency, optional `interPacketDelayMs` and private sanitized diagnostics.
#### Scenario: Serial pacing
- **WHEN** concurrency is unset or 1
- **THEN** pace after settlement. Skip single-packet delay
#### Scenario: Pinned concurrency
- **WHEN** several authorized packets run
- **THEN** pace starts within deadlines/reservations, cap concurrency and bind results to packets
- **AND** on failure/cancellation, halt launches, settle siblings, protect diagnostics and bar partial acceptance. Readmit exact retries separately
#### Scenario: Invalid config/isolation
- **WHEN** settings exceed bounds or isolation unproved
- **THEN** deny launch. Separately admitted serial runs must match settings
#### Scenario: Upstream refusal
- **WHEN** CLI reports rate limiting/overload/auth refusal
- **THEN** keep only bounded class. Omit raw bodies/headers/credentials

### Requirement: Bounded reviewer timeout configuration

Each invocation SHALL bound wall time and prove tree settlement. `timeoutMs` defaults to 300000, caps at 600000 and yields to tighter deadlines.
#### Scenario: Timeout bounds
- **WHEN** setup or runtime checks a timeout
- **THEN** accept default and valid pins ≤600000 within enclosing limits and reject higher values
#### Scenario: Surviving descendants
- **WHEN** review stops, expires or leaves descendants after leader exit
- **THEN** settle original tree and recheck worktree. Retain outcome. Unproved settlement bars acceptance/replacement

### Requirement: Direct CLI reviewer sessions

Independent review SHALL default to fresh noninteractive installed CLI sessions on Linux/Windows/macOS using normal host auth, trusted adapter and manifest-verified disposable packet workspace outside repo.
#### Scenario: CLI dispatch
- **WHEN** authorized settings select `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy`
- **THEN** map model and supported effort to fresh read-only per-packet sessions without prior state/live inputs/auth clones/relays
- **AND** deny unknown settings/unavailable invocation/session mismatch without fallback
#### Scenario: Worktree readback
- **WHEN** launching with verified assigned export copies
- **THEN** capture actual HEAD/full Git status prelaunch and postsettlement. Compare tracked/staged/untracked state to preflight
- **AND** reject drift/lost observations/export changes/incomplete postflight. Keep diagnostics and operator files

### Requirement: Strict offline review receipt replay

Offline `--verify` SHALL check one sealed receipt per assigned packet against independently pinned identity/content/disposition/integrated-parent proof. Default to whole-file.
#### Scenario: Complete receipt
- **WHEN** fresh settled session ends with one valid five-line `BEGIN_REVIEW_RECEIPT`/`END_REVIEW_RECEIPT` frame
- **THEN** allow prior prose. Check exact candidate/raw plan identity, packet paths/digests, session/coverage/findings
- **AND** whole-file needs paired structured reads of all assigned bytes. Standalone uses whole-file. Receipt-only needs verified integrated policy and no open findings/waivers
#### Scenario: Adverse output
- **WHEN** missing/repeated/malformed/truncated/ambiguous/stale/nonfinal frame, unsafe paths or inconsistent verdict/findings
- **THEN** reject without network/profile access. Reject drift, unproved settlement/coverage, dirty postflight and missing packets. Versioned candidate replay marks canonical unassigned citations unresolved

### Requirement: Integrated review proof level selection

Receipt-only SHALL require explicit selection by the verified integrated parent. Default to whole-file and preserve frozen proof interpretation.
#### Scenario: Receipt-only admission
- **WHEN** original parent selects Level 1 (`receipt-only`) and fresh verified receipts cover all packets
- **THEN** verify identity/integrity/gates/authority/zero waivers before approach/candidate/finish/closure. Require exact native runtime and host qualification for supported adapters
#### Scenario: Standalone replay
- **WHEN** exact single-run grant covers standalone versioned candidate
- **THEN** check whole-file proof against independent expectation/retained status/complete receipts/structured reads
#### Scenario: Whole-file proof
- **WHEN** verified parent selects Level 2 (`whole-file-read`) or original strict default
- **THEN** require paired reads matching assigned bytes. Reject detectably unsupported launches. Keep proof in replay/recovery
#### Scenario: Invalid proof selection
- **WHEN** proof is unknown, duplicate, unverified, inconsistent or selected only by candidate/caller/host config
- **THEN** deny admission; keep proof. Replay legacy evidence with original policy/schema/verifier pin

### Requirement: Review proof provenance through protected finish

Newly governed status, finish readiness and closeout `evidence/receipt.json` SHALL keep sealed original-parent proof.
#### Scenario: Proof provenance
- **WHEN** review accepts exact approved identity
- **THEN** keep `proofLevel` (`receipt-only` or `whole-file-read`), reviewed identity/seal/decision references
- **AND** keep reviewed SHA/exact final HEAD/ancestry/gates/proof through task-only/eligible PR-fix lineage. Closure keeps its own exact review
#### Scenario: Unsupported provenance
- **WHEN** governed proof missing/altered/weaker or inconsistent with retained evidence
- **THEN** deny admission/replay. Level 1 claims no whole-file evidence and waives no findings

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude/Codex/Pi SHALL use approved normal host auth. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Keep auth paths/credentials/private config out of exports/output. Maintain credential-free metadata checks and independent runtime-control binding.
#### Scenario: Host profile
- **WHEN** supported pinned client has approved host login without shell API key
- **THEN** use native home or supported auth location for fresh sessions and keep read-only/ambient tooling/workspace/settlement controls
- **AND** Claude Level 2 OAuth excludes ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and requires structured whole-file reads
#### Scenario: Auth and role boundaries
- **WHEN** qualified Grok Level 1 uses explicit-key auth
- **THEN** allow XAI_API_KEY with required controls and bounded disposable profile. Exclude arbitrary config. Keep other clients' required disposable profiles/approved auth. Hermes/hermes-dev remain ineligible.

### Requirement: Actionable private native-output diagnostics
Direct-CLI SHALL keep a secret-free enum reason on native sanitization failure and give clear strict-framing instructions.
#### Scenario: Native diagnostics
- **WHEN** startup inventory/host-path redaction/read coverage/stream schema rejects native output
- **THEN** seal reason class without raw output/secrets/unvalidated labels/private paths
- **AND** allow benign prose before `BEGIN_REVIEW_RECEIPT`. Require one final five-line receipt. Reject bad frames or text after `END_REVIEW_RECEIPT`

### Requirement: Separately authorized reviewer smoke probe
Offer credential-free and opt-in live probes for pinned Claude and eligible Level 1 Grok/Codex/Pi. Live probes SHALL use one tiny synthetic one-file packet and one fresh supervised run settling within 30 s of startup.
#### Scenario: Pinned client probe
- **WHEN** pinned runtime has native cost controls and separate operator authority covers exact proof level and one bounded probe
- **THEN** reserve spend, apply native caps and seal scoped compatibility or classified refusal
#### Scenario: Probe without dollar cap
- **WHEN** pinned runtime has no native dollar cap
- **THEN** require distinct exact single-run authority and either verified bounded entitlement or enforced provider cap. Keep deadline/containment
- **AND** identify controls. Reject unsafe bounds/unsettled processes/unexpected tools/reused authority. Probes grant no other runs/qualification and replace no review/finish.

### Requirement: Targeted pull-request fix after an accepted checkbox-only child
Protected finish SHALL admit one PR-fix commit touching 1–3 approved files after a zero-waiver reviewed commit's verified checkbox-only child. Keep all three exact SHAs/separate gates/original check-run provenance through finish/integration/replay.
#### Scenario: Exact fix parent
- **WHEN** verified accepted child is sole fix parent. Complete declaration and changed/impacted postimages fit one targeted packet
- **THEN** one fresh independent zero-waiver delta review may cover exact fix vs child. Keep original full review scope/SHA
- **AND** verify the checkbox edge under accepted task authority, gate all three SHAs separately and bind original GitHub checks to child
#### Scenario: Invalid lineage
- **WHEN** ineligible task/mode edit, differing parent/original check/gate/session/scope, missing/changed required postimage, oversized packet or remaining findings/waivers
- **THEN** deny targeted finish. Require separate full candidate review admission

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
Independently admitted framing-only receipt retries SHALL retain valid same-review packets and bar incomplete coverage.
#### Scenario: Framing retry
- **WHEN** valid retained seals, failed packet receipt-invalid only and original processes settled
- **THEN** allow fresh isolated retry with new reservation. Keep export SHA-256/HEAD/config SHA-256/assignment/original review ID
- **AND** verify both packet sets/full zero-waiver coverage/integrity/settlement offline before acceptance
#### Scenario: Unsafe reuse
- **WHEN** identity/scope/config/bytes/settlement/classification differs or is uncertain, or other findings remain open
- **THEN** deny reuse. Require full independently admitted review

### Requirement: Local fix-cycle delta review
Reviewer SHALL admit local fix review only with verified reviewed parent/complete bounded packet/exact lineage/zero waivers.
#### Scenario: Eligible correction
- **WHEN** direct child changes ≤3 files for 1–2 low findings from retained independent parent review. One packet fits full declaration/impacted postimages/fix
- **THEN** review exact child vs parent in a fresh independent session. Replay checks parent review/dispositions/coverage and zero open findings/waivers
- **AND** keep exact-child gates and original review identity
#### Scenario: Ineligible correction
- **WHEN** lineage/severity/scope/completeness/proof is uncertain, or fix adds uncovered changes
- **THEN** deny delta review. Require independent full exact-child review

### Requirement: Qualified review concurrency
Higher concurrency SHALL require separate pinned-host/rate-limit/containment/reservation qualification per value.
#### Scenario: Select concurrency
- **WHEN** configured concurrency is 3–5
- **THEN** require exact host qualification/bounded reservations/process isolation. Else fail or use an independently admitted lower qualified setting

### Requirement: Hash-bound correction receipt
Compact receipts SHALL bind full correction in sealed request/export via canonical JSON SHA-256; terminal identity omits the object.
#### Scenario: Matching correction
- **WHEN** compact receipt hash exactly matches and sealed request/export agree
- **THEN** verify full before/amended inventories offline and require receipt/coverage checks
#### Scenario: Invalid correction
- **WHEN** correction bytes, hash, request, export or inventories differ, or schema is unknown/mixed
- **THEN** deny acceptance. Keep original schema and rules for legacy replay.

### Requirement: Actual review spend settlement
New token budgets SHALL log run/change usage in durable ledger and conservatively handle missing telemetry within bounds. Unlimited keeps deterministic loop guards without token/USD caps. Frozen USD reviews keep accounting/replay pins.
#### Scenario: Budget preflight
- **WHEN** provable run bound exceeds either remaining token limit
- **THEN** launch no packets
#### Scenario: Verified usage
- **WHEN** settled run proves input/output/reasoning-token usage
- **THEN** count each token once; retain provenance; prevent resettlement
#### Scenario: Invalid telemetry
- **WHEN** required telemetry is absent
- **THEN** hold conservative reservation against same change cap across runs, even after circuit-breaker stops. Report no measured usage
- **WHEN** telemetry is malformed or unverified
- **THEN** fail closed; keep hold until operator disposition
#### Scenario: Outstanding hold
- **WHEN** missing-telemetry hold plus later run bound exceeds change token cap
- **THEN** deny provider contact until verified settlement or expressly authorized evidenced disposition
#### Scenario: Unlimited review
- **WHEN** valid unlimited config is explicit
- **THEN** omit token/USD caps. Keep finite packet/round limits and exact evidence
#### Scenario: Standalone and legacy
- **WHEN** operator explicitly authorizes standalone review without OpenSpec parent
- **THEN** bind versioned token/unlimited budget/caps/exact request/host/durable ledger. Reject malformed/unbound config
- **WHEN** replaying an existing standalone USD grant
- **THEN** verify with original pinned schema and authority without conversion/reset

### Requirement: Bounded automatic review recovery
Adopted low-touch SHALL count bounded automatic framing/transport retries and deterministic Cycle-1 resets separately, keeping spend/identity/settlement/authority limits.
#### Scenario: Eligible recovery
- **WHEN** settled run has classified invalid receipt/timeout/transport failure, or Cycle-1 resets correction on identical validated plan bytes
- **THEN** consume automatic allowance and fresh worst-case reservation prelaunch. Keep operator review count
#### Scenario: Unsafe recovery
- **WHEN** exhausted allowance/spend, differing identity/validated bytes or unproved settlement/classification
- **THEN** stop recovery. Bar partial acceptance

### Requirement: Review preparation deduplicates attachments
Preparation SHALL omit attachments already in diff/packet inventory and report in `deduplicatedAttachments` without coverage or byte changes.
#### Scenario: Redundant attachment
- **WHEN** candidate packet inventory already contains an attachment
- **THEN** report path and omit duplicate bytes
#### Scenario: Distinct attachment
- **WHEN** candidate packet inventory lacks an attachment
- **THEN** retain it under existing validation and coverage rules

### Requirement: Detached reviewer workspace automation preserves independence
Preparation SHALL offer clean detached reviewer clone outside target worktree and quarantine superseded clones without recursive deletion.
#### Scenario: Detached clone
- **WHEN** automatic detached preparation is requested
- **THEN** verify clean detached clone and workspace separation before exposure
#### Scenario: Superseded clone
- **WHEN** identified superseded clone qualifies for same-filesystem retirement
- **THEN** rename intact into private mode-0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine
#### Scenario: Unsafe quarantine
- **WHEN** unproved safe separation/ownership/same-filesystem rename
- **THEN** stop without workspace deletion/replacement

### Requirement: Orca worker interaction qualification
Worker workflow SHALL keep qualified Direct-CLI from Orca. Advertise Orca same-session workers only with independent process/session ID/read-only/interaction proof.
#### Scenario: Unqualified Orca
- **WHEN** Orca environment lacks matching interaction qualification
- **THEN** keep explicitly selected qualified Direct-CLI. Infer no fallback or interaction from env
#### Scenario: Qualified interaction
- **WHEN** Orca interaction is separately qualified for exact host/session
- **THEN** select it only within role/authority/sandbox restrictions

### Requirement: Settle the original macOS reviewer under the hard no-fork limit
macOS supervisor SHALL prove process creation impossible before executable admission and set hard limit pre-exec. Settle original child and both pipes within retained time/resource caps.
#### Scenario: No-fork exit
- **WHEN** original unprivileged reviewer exits with ambiguous Darwin group signaling permissions
- **THEN** confirm via owned child exit and capture-pipe settlement
- **AND** avoid signaling numerically matching groups on the no-fork route.
#### Scenario: No-fork timeout/cancel
- **WHEN** original child is unsettled at declared stop
- **THEN** terminate only still-owned child. Keep outcome. Report settlement after reap and full capture
#### Scenario: Unproved containment/settlement
- **WHEN** failed creation-denial probe/hard limit, unreapable original child or unsettled child pipes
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
Reviewer SHALL permit pinned fallback, verify receipts against pinned model that ran each packet and enforce original grant/ledger.
#### Scenario: Eligible upstream failure
- **WHEN** pinned `agy` primary `claude-opus-5-5-medium` has verified overload/rate limiting/model unavailability
- **THEN** retry may use pinned `gemini-4-carbon-medium` within original reservation/packet bounds
#### Scenario: Ineligible fallback
- **WHEN** receipt names neither pinned model or failure is ineligible
- **THEN** deny fallback or receipt acceptance

### Requirement: Approach containment limitation classification
Charter review SHALL treat read-only reviewer inability to run shell or rehash external files as a declared containment limit, not a packet gap.
#### Scenario: Read-only sandbox
- **WHEN** declared read-only sandbox blocks shell use or external file access
- **THEN** record containment without packet repair
#### Scenario: Missing input
- **WHEN** required exported input is absent
- **THEN** use existing packet-gap procedure

### Requirement: Review convergence circuit breaker
New budgets SHALL require finite packet or round guards. Default round guard SHALL stop after two rounds and recommend cross-family second opinion or operator Decision Card.
#### Scenario: Non-convergence
- **WHEN** unresolved findings remain at configured guard
- **THEN** pause and show findings and decision options
#### Scenario: Invalid guard
- **WHEN** absent/malformed/unsupported budget mode/token bound/guard
- **THEN** deny admission before provider contact.

### Requirement: Offline review admission authoring
One offline CLI command SHALL bind retained expectation/host/ledger to existing runtime/ledger IDs, write private admission and immediately run normal offline verification.
#### Scenario: Valid admission
- **WHEN** valid schema-2 limits include positive overhead and retained inputs match
- **THEN** write mode-0600 `admission.json` and report normal offline verification as separate admissions
#### Scenario: Invalid inputs
- **WHEN** invalid/mismatched budget, runtime, ledger identity or custody
- **THEN** fail closed before review grant/launch

### Requirement: Bounded whole-file review export
Reviewer SHALL support whole files ≤131,072 bytes in Direct-CLI prep/replay. Seal all bytes. Keep path/secret scans, exact candidate custody and independent aggregate export/packet/feasibility/reply bounds.
#### Scenario: Files above 64 KiB
- **WHEN** eligible Direct-CLI candidate edits workflow guide and Direct-CLI review tests with exact postimages >65,536 and ≤131,072 bytes
- **THEN** prepare and replay seals for both full postimages
#### Scenario: Inclusive boundary
- **WHEN** otherwise admissible file is 131,072 bytes
- **THEN** seal all bytes
#### Scenario: First excess byte
- **WHEN** whole file is 131,073 bytes
- **THEN** fail before exposure
#### Scenario: Independent guards
- **WHEN** in-bound file fails path, secret, aggregate, packet feasibility or custody checks
- **THEN** reject before exposure

### Requirement: Bounded cumulative review packet allowance
Cap cumulative packets per change ledger independently of export/token/review/round bounds. Signed extensions SHALL bind exact verified integrated policy for plan/ledger, base caps and integrated ceiling.
#### Scenario: Default multi-packet rounds
- **WHEN** fresh integrated ledger with shipped defaults reserves one charter packet and candidate rounds of five and six
- **THEN** admit all three without packet overrides/extensions. Keep other caps
#### Scenario: Signed extension
- GIVEN the change has exhausted only its base cumulative packet allowance
- **WHEN** valid signed extension raises that allowance within integrated ceiling
- **THEN** reserve on same ledger without resetting reservations
- **AND** deny beyond extension. Replay grants no capacity
#### Scenario: Invalid extension
- **WHEN** extension is over ceiling, stale, replayed, unsigned, modified or for another plan/ledger
- **THEN** deny added packet authority
#### Scenario: Different policy
- **WHEN** correctly signed extension binds different policy revision with identical base caps/ceiling
- **THEN** reject before changing ledger allowance

### Requirement: Resolved identity for cross-shell admission
Admission SHALL bind trusted resolved tools and applicable config/runtime roots, keeping offline replay of existing evidence.
#### Scenario: Equivalent shells
- **WHEN** prep/admission PATH orders differ but applicable trusted tools/roots resolve identically
- **THEN** PATH order alone cannot bar admission
#### Scenario: Environment drift
- **WHEN** resolved tools/config/runtime identity changes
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
Direct-CLI prep/replay SHALL use bounded, verified Git reads. Preserve export bytes, revision/lineage checks and custody. Verify batch object ID, type, size, content and framing. Limit immutable reuse to the invocation, verified repo/store, format and exact revision/tree. Recheck mutable repo/filesystem state.
#### Scenario: Cross-host equivalence
- **WHEN** prep/replay read pinned admissible candidate including plan/patch/preimages/postimages/fix evidence
- **THEN** batching/reuse keep individual verified read bytes, packet membership, hashes and replay
#### Scenario: Invalid Git output
- **WHEN** batch has missing/wrong-type/oversized objects or mismatched/reordered/truncated/corrupt/trailing data
- **THEN** fail pre-exposure. Alternative reads cannot admit failed result
#### Scenario: Mutable state
- **WHEN** repeat prep/replay sees topology/replace refs/grafts/alternates/attributes/index/sealed files change
- **THEN** recheck safety/custody and reject forbidden topology. Recompute attribute-sensitive diff bytes if reuse is unproved

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging the standalone reviewer and its orchestration bundle
- **THEN** reviewer inventory has at most 45 files (50-file distribution cap)
- **AND** every script is at most 50,000 bytes with a headroom warning at 46,000 bytes
- **AND** `SKILL.md` is at most 5,800 characters
- **AND** both packages retain all public CLI entrypoints and byte-identical shared delivery modules

### Requirement: Windows reviewer launch paths

Worktree launcher and native supervisor SHALL share Windows cwd and client executable path handling.

#### Scenario: Select a Windows working directory

- **WHEN** a reviewer launches in a Windows working directory
- **THEN** a directory below 259 characters stays plain
- **AND** a longer drive or UNC path uses its extended-length form

#### Scenario: Preserve a Windows batch executable

- **WHEN** a Windows reviewer executable ends in a CMD or BAT extension with optional trailing periods or whitespace
- **THEN** launch passes plain executable path as spelled
