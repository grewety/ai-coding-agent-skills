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

Versioned requests SHALL pin manifest, fresh independent session and exact plan/candidate. Only trusted local pins set executable/settings.
#### Scenario: Prepare/check
- **WHEN** preparing/checking offline
- **THEN** check candidate/closure diff, exact base/plan/candidate IDs, assignments and approved gates/attachments. For approach review, check the full plan inventory, pinned charter, packet and ledger instead of the candidate/closure diff.
#### Scenario: Unsafe export
- **WHEN** invalid/stale/unapproved/suspect/symlinked/unsafe input
- **THEN** stop prelaunch. Report failure without leaking suspect bytes
#### Scenario: Oversized diff
- **WHEN** packets split
- **THEN** cover all diff entries/required files. Missing, failed or inconsistent packets bar acceptance
#### Scenario: Request authority
- **WHEN** given commands/args/credentials/env/access overrides/unrelated paths
- **THEN** reject invalid requests. Trusted settings govern admitted data

### Requirement: Sealed and independently verifiable handovers

Reviewer SHALL publish raw capture separately from immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Offline `--verify` SHALL check independent identity/hash pins before use.
#### Scenario: Native verdict
- **WHEN** candidate/approach review ends
- **THEN** retain literal verdict/receipt/target. Separate completion/findings/acceptance
- **AND** bar stale/partial/altered/conflicting results. Exit status and no findings cannot prove clean verdict
#### Scenario: Malformed approach retry
- **WHEN** verified malformed approach receipt and unused same-binding retry
- **THEN** exclude from charter-v1 ledger. Allow one fresh bounded same-input retry at zero correction cost
- **AND** stop on second failure. Packet-gap repair needs separate charter decision

### Requirement: Bounded safe worker capture

Adapters SHALL bound time/streams, prove required tree quiescence and prevent evidence clobbering.
#### Scenario: Deadline or quota
- **WHEN** descendants outlive leader or deadline/either quota exceeded
- **THEN** bound capture, separate native/supervisor outcomes and require termination or no-write proof to finish/replace
#### Scenario: Transport/publisher rejection
- **WHEN** unsafe/aliased/symlinked/nonregular/existing destination or invalid/oversized capture
- **THEN** fail without other edits or admissible success

### Requirement: Sealed candidate receipt rejection

Identity/schema failure SHALL seal per-packet `receipt-invalid` and retain capture.
#### Scenario: SHA mismatch after reads
- **WHEN** fully read candidate packet gives wrong receipt SHA
- **THEN** seal report/raw capture and halt packets
- **AND** replay rejection offline on identical inputs without reconstruction errors or admission

### Requirement: Verified planning-path relocation for record-only closure

Prep/replay SHALL accept only verified record-only moves retaining raw frozen identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- **WHEN** all active plans including admitted custom artifacts move to one canonical dated archive with identical bytes/modes
- **THEN** use actual closure diff/SHA/moved inventory for `--prepare`, `--check`, `--mode candidate` and `--verify`. Retain reviewed-task normalization
#### Scenario: Ambiguous or changed archive
- **WHEN** ambiguous/unsafe move, changed/mixed plans, extra/missing inputs or out-of-scope source/spec edits
- **THEN** stop prelaunch. Retain original identity/predecessor/digest/candidate

### Requirement: Offline review packet feasibility

Reviewer SHALL check trusted settings and packet fit offline against native turn/time/evidence caps pre-exposure.
#### Scenario: Packet boundary
- **WHEN** whole-file audit has native turn cap
- **THEN** fit audit plus pinned ten-turn reserve
#### Scenario: Invalid budget or size
- **WHEN** independent pins missing/mismatched/undersized
- **THEN** report packet/bound. Preserve inputs. No provider contact

### Requirement: Trusted host binding before paid automatic exposure

Pre-billing, verify external host config SHA-256 and exact phase/input/effective settings reservation. Durable binding SHALL cover all sessions/probes. Other runs need separate authority.
#### Scenario: Missing launch binding
- **WHEN** absent/wrong/stale/redeemed host pin or reservation
- **THEN** bar provider contact, retain authority mode and exclude settings/accounting from packets

### Requirement: Packet-scoped acceptance and finding paths

Prompts SHALL scope file criteria and canonical repo-relative citations by packet. Outside notes warn but count neither as in-scope findings nor zero-waiver support.
#### Scenario: Correction context
- **WHEN** file corrections span packets
- **THEN** verify assignments offline. Repeat shared criteria in each
#### Scenario: Unassigned finding path
- **WHEN** unrelated or misassigned path
- **THEN** warn, continue eligible packets and require resolution proof to accept
#### Scenario: Open cross-packet finding
- **WHEN** B leaves A's flag on B's file open
- **THEN** finish eligible packets. Accept only with independently verified fix or independent evidence and reasons refuting it
#### Scenario: Invalid citation
- **WHEN** absolute/traversal-aliased path or malformed receipt identity
- **THEN** reject finding/evidence per integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics

Paid review SHALL reserve spend durably prelaunch. Keep qualified concurrency, optional `interPacketDelayMs` and private sanitized diagnostics.
#### Scenario: Serial pacing
- **WHEN** concurrency defaults or is 1
- **THEN** pace after settlement unless single packet
#### Scenario: Pinned concurrency
- **WHEN** several packets authorized
- **THEN** pace launches within deadlines/reservations and concurrency cap. Bind per-packet results
- **AND** failure/cancel stops launches. Settle siblings, protect diagnostics, bar partial acceptance and readmit exact retries separately
#### Scenario: Invalid config/isolation
- **WHEN** out of bounds or isolation unproved
- **THEN** block. Separate serial admission requires matching settings
#### Scenario: Upstream refusal
- **WHEN** CLI reports throttling/overload/auth refusal
- **THEN** keep only bounded class, no bodies/headers/credentials

### Requirement: Bounded reviewer timeout configuration

Invocations SHALL bound wall time and prove tree settlement. `timeoutMs` defaults to 300000, max 600000 or tighter deadline.
#### Scenario: Timeout bounds
- **WHEN** checking setup/runtime timeout
- **THEN** accept default or valid pin ≤600000 within enclosing limits. Reject excess
#### Scenario: Surviving descendants
- **WHEN** stopped, timed out or descendants outlive leader
- **THEN** settle original tree, recheck worktree and keep outcome. Bar acceptance/replacement without proof

### Requirement: Direct CLI reviewer sessions

Independent review SHALL default to fresh noninteractive installed CLI sessions on Linux/Windows/macOS with normal host auth, trusted adapter and manifest-verified disposable packet workspace outside repo.
#### Scenario: CLI dispatch
- **WHEN** authorized `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy` selected
- **THEN** map model/supported effort per fresh read-only packet session without prior state/live inputs/auth clones/relays
- **AND** bar unknown settings/unavailable invocation/session mismatch without fallback
#### Scenario: Worktree readback
- **WHEN** launching verified assigned copies
- **THEN** record actual HEAD/full Git status prelaunch and postsettlement. Compare tracked/staged/untracked to preflight
- **AND** reject drift/lost observations/export changes/incomplete postflight. Keep diagnostics/operator files

### Requirement: Strict offline review receipt replay

Offline `--verify` SHALL match exactly one sealed receipt per assigned packet for single-stage review and exactly two ordered sealed stage receipts per assigned packet for opted-in two-stage review. Verify each receipt against independent identity/content/disposition/integrated-parent proof pins. Default whole-file.
#### Scenario: Complete receipt
- **WHEN** fresh settled session ends in one valid five-line `BEGIN_REVIEW_RECEIPT`/`END_REVIEW_RECEIPT` frame
- **THEN** allow prior prose. Verify exact candidate/raw plan, packet paths/digests, session/coverage/findings
- **AND** whole-file (mandatory standalone) pairs structured reads for every assigned byte. Receipt-only needs verified integrated policy and no open findings/waivers
#### Scenario: Adverse output
- **WHEN** absent/repeated/malformed/truncated/ambiguous/stale/nonfinal frame, unsafe paths, verdict/finding mismatch, drift, unproved settlement/coverage, dirty postflight or missing packets
- **THEN** reject offline without profile access. Versioned candidate replay leaves canonical unassigned citations unresolved

#### Scenario: Ordered stage receipts
- **WHEN** an opted-in packet has a missing, duplicated, reversed or extra stage receipt
- **THEN** reject offline even if the aggregate reports a pass

### Requirement: Integrated review proof level selection

Receipt-only SHALL require verified integrated parent opt-in. Default whole-file. Honor frozen rules.
#### Scenario: Receipt-only admission
- **WHEN** original parent opts into Level 1 (`receipt-only`) with fresh verified receipts for all packets
- **THEN** check identity/integrity/gates/authority/zero waivers before approach/candidate/finish/closure. Require exact native runtime and host qualification for supported adapters
#### Scenario: Standalone replay
- **WHEN** exact one-run standalone versioned candidate grant applies
- **THEN** check whole-file against independent expectation/retained status/full receipts/structured reads
#### Scenario: Whole-file proof
- **WHEN** verified parent selects Level 2 (`whole-file-read`) or strict default
- **THEN** pair reads matching assigned bytes. Bar detectably unsupported launches. Keep proof in replay/recovery
#### Scenario: Invalid proof selection
- **WHEN** unknown/duplicate/unverified/inconsistent proof or selection only by candidate/caller/host config
- **THEN** deny. Retain proof. Replay legacy with original policy/schema/verifier pin

### Requirement: Review proof provenance through protected finish

Newly governed status, finish readiness and closeout `evidence/receipt.json` SHALL retain sealed original-parent proof.
#### Scenario: Proof provenance
- **WHEN** exact approved identity accepted
- **THEN** retain `proofLevel` (`receipt-only` or `whole-file-read`), reviewed identity/seal/decision refs
- **AND** retain reviewed SHA/exact final HEAD/ancestry/gates/proof across task-only/eligible PR-fix lineage. Closure keeps its own exact review
#### Scenario: Unsupported provenance
- **WHEN** governed proof missing/altered/weaker or contradicts retained evidence
- **THEN** bar admission/replay. Level 1 claims no whole-file proof and waives nothing

### Requirement: Private host authentication for Direct-CLI reviewers
Live Claude/Codex/Pi SHALL use approved normal host auth except for an eligible terminal schema 4 Claude apiKeyFailover. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Never export/output auth paths, credentials or private config. Check metadata credential-free. Bind runtime controls independently.
#### Scenario: Host profile
- **WHEN** supported pinned client has approved host login but no shell key
- **THEN** use native home or supported auth path in fresh sessions with read-only/ambient tooling/workspace/settlement controls
- **AND** Claude Level 2 OAuth bars ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and needs structured whole-file reads
#### Scenario: Auth and role boundaries
- **WHEN** qualified Level 1 Grok uses a key
- **THEN** allow XAI_API_KEY with required controls, bounded disposable profile and no arbitrary config. Keep others' required disposable profiles/approved auth. Bar Hermes/hermes-dev

#### Scenario: Credential isolation
- **WHEN** schema 4 Claude OAuth or failover runs, including with no authentication.home
- **THEN** strip ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN from free stages, metadata probes and unrelated children. Preserve schema 3 behavior
- **AND** keep the opaque whole-host configurationSha256 pin. Exclude key and locator values and their individual hashes from environmentRootsSha256, expectations, receipts, exports and diagnostics

#### Scenario: Late private file access
- **WHEN** all free stages prove quota exhaustion and a paid reservation is durable
- **THEN** accept only an absolute owner-private regular file outside repository, export and evidence roots, at most 16 KiB, single link, no symlink traversal, POSIX 0600 or owner-private Windows ACL
- **AND** load exactly one literal ANTHROPIC_API_KEY assignment into a disposable Claude child with --max-budget-usd and no OAuth state, token or provider overrides

#### Scenario: Offline operation
- **WHEN** preparing, checking, admitting, probing or verifying
- **THEN** never stat or read the key file. Verify eligible receipts after file deletion and reject unauthorized host locator changes

### Requirement: Actionable private native-output diagnostics
Direct-CLI SHALL explain strict framing and keep secret-free enum reasons for native sanitization failures.
#### Scenario: Native diagnostics
- **WHEN** startup inventory/host-path redaction/read coverage/stream schema bars native output
- **THEN** seal class without raw output/secrets/unvalidated labels/private paths
- **AND** allow benign prose before `BEGIN_REVIEW_RECEIPT`. Demand one final five-line receipt, no bad frames or text after `END_REVIEW_RECEIPT`

### Requirement: Separately authorized reviewer smoke probe
Offer credential-free and opt-in live probes for pinned Claude and eligible Level 1 Grok/Codex/Pi. Live probes SHALL settle one fresh supervised run on one tiny synthetic one-file packet within 30 s of startup.
#### Scenario: Pinned client probe
- **WHEN** pinned runtime has native cost controls and separate operator grant pins proof level and one bounded probe
- **THEN** reserve spend, enforce native caps and seal scoped compatibility or classified refusal
#### Scenario: Probe without dollar cap
- **WHEN** pinned runtime lacks native dollar cap
- **THEN** require separate exact one-run grant plus either verified bounded entitlement or enforced provider cap. Keep deadline/containment
- **AND** name controls. Reject unsafe bounds/unsettled processes/unexpected tools/reused grants. Probes grant no further runs/qualification or review/finish credit

### Requirement: Targeted pull-request fix after an accepted checkbox-only child
Protected finish SHALL admit one PR-fix commit on 1–3 approved files after a verified checkbox-only child of a zero-waiver reviewed commit. Keep all three exact SHAs, separate gates and original check-run provenance through finish, integration and replay.
#### Scenario: Exact fix parent
- **WHEN** accepted child alone parents fix and full declaration plus changed/impacted postimages fit one targeted packet
- **THEN** allow one fresh independent zero-waiver review of exact fix vs child. Keep original full review scope/SHA
- **AND** verify checkbox edge under accepted task authority. Retain separate gates for all three exact SHAs and original GitHub check provenance on child
#### Scenario: Invalid lineage
- **WHEN** ineligible task/mode edit, parent/original check/gate/session/scope mismatch, missing/changed required postimage, oversized packet or open findings/waivers
- **THEN** deny targeted finish. Require separate full candidate review admission

### Requirement: Approach replay distinguishes declared deferrals from coverage gaps
Offline replay SHALL keep charter-v1 readiness for admitted declared deferrals/containment limits but block coverage gaps/open in-scope ledger items.
#### Scenario: Declared limitations
- **WHEN** approach review has selected proof, only valid charter-bound deferrals/containment limits, no findings and no open in-scope items
- **THEN** retain readiness and log limits
#### Scenario: Unresolved coverage
- **WHEN** approach has packet or other coverage gaps or open in-scope items
- **THEN** block freeze
#### Scenario: Candidate coverage
- **WHEN** candidate coverage limited or bound identity/framing/selected proof fails
- **THEN** bar zero-waiver acceptance

### Requirement: Exact packet receipt retry
Independently admitted framing-only retries SHALL keep valid same-review packets and require full coverage.
#### Scenario: Framing retry
- **WHEN** valid retained seals, receipt-invalid only and original processes settled
- **THEN** allow fresh isolated retry on new reservation. Pin original export/config SHA-256s, HEAD, assignment and review ID
- **AND** before acceptance verify both sets, full zero-waiver coverage, integrity and settlement offline
#### Scenario: Unsafe reuse
- **WHEN** identity/scope/config/bytes/settlement/classification differs or is unclear, or other findings open
- **THEN** deny reuse. Require full independently admitted review

### Requirement: Local fix-cycle delta review
Local fix review SHALL proceed only with verified reviewed parent, complete bounded packet, exact lineage and zero waivers.
#### Scenario: Eligible correction
- **WHEN** direct child edits ≤3 files for 1–2 low findings from retained independent parent review and one packet fits full declaration/impacted postimages/fix
- **THEN** freshly review exact child vs parent independently. Replay checks parent review/dispositions/coverage and zero open findings/waivers
- **AND** retain exact-child gates and original review ID
#### Scenario: Ineligible correction
- **WHEN** uncertain lineage/severity/scope/completeness/proof or uncovered changes
- **THEN** bar delta. Require independent full exact-child review

### Requirement: Qualified review concurrency
Direct-CLI review SHALL default `packetConcurrency` to 1 and accept only integers from 1 through 3.
Every setting above 1 SHALL retain bounded reservations and process isolation. Admission SHALL verify each setting separately against the pinned host, rate limits, containment and reservations.

#### Scenario: Reject unsupported concurrency
- **WHEN** a caller supplies a non-integer or a value outside 1 through 3, including 4 or 5
- **THEN** reject the setting before launch even if qualification evidence is supplied

#### Scenario: Qualify concurrent receipt-only Grok review
- **WHEN** schema-2 receipt-only Grok selects concurrency 2 or 3
- **THEN** require a verified private `native-reviewer-qualification` matching the exact host configuration, runtime and proof level before launch

#### Scenario: Select concurrency
- **WHEN** incremental or paired review selects concurrency 3
- **THEN** also require a verified `review-concurrency-qualification` for the pinned configuration, runtime, containment and rate limits of each reviewer, in reviewer order for paired review
- **AND** reject launch if any required qualification is missing or mismatched

#### Scenario: Admit a lower setting
- **WHEN** a caller reduces concurrency from 3 to 2 or 1
- **THEN** require admission matching the lower setting and reject reuse of qualification evidence for 3
- **AND** reject any `review-concurrency-qualification` record below 3, even when native qualification is required

### Requirement: Hash-bound correction receipt
Compact receipts SHALL pin full sealed request/export correction by canonical JSON SHA-256. Omit object from terminal identity.
#### Scenario: Matching correction
- **WHEN** compact hash matches exactly and sealed request/export agree
- **THEN** check full before/amended inventories offline plus receipt and coverage
#### Scenario: Invalid correction
- **WHEN** correction bytes/hash/request/export/inventories differ or schema unknown/mixed
- **THEN** reject. Replay legacy with original schema/rules

### Requirement: Actual review spend settlement
New token budgets SHALL durably log run/change usage in ledger and conservatively bound telemetry gaps. Unlimited keeps deterministic loop guards. Preserve frozen USD accounting/replay pins.
#### Scenario: Budget preflight
- **WHEN** proven run bound exceeds either token balance
- **THEN** launch no packets
#### Scenario: Verified usage
- **WHEN** settled run proves input/output/reasoning tokens
- **THEN** count once with provenance. Bar resettlement
#### Scenario: Invalid telemetry
- **WHEN** required telemetry missing
- **THEN** keep conservative hold against same change cap across runs, even after circuit-breaker stops. Report no measured usage
- **WHEN** malformed/unverified telemetry
- **THEN** fail closed. Hold until operator disposition
#### Scenario: Outstanding hold
- **WHEN** missing-telemetry hold plus later bound exceeds change cap
- **THEN** bar provider pending verified settlement or expressly authorized evidenced disposition
#### Scenario: Unlimited review
- **WHEN** valid explicit unlimited mode
- **THEN** no token/USD caps. Keep finite packet/round caps and exact evidence
#### Scenario: Standalone and legacy
- **WHEN** operator explicitly grants standalone review without OpenSpec parent
- **THEN** pin versioned token/unlimited budget/caps/exact request/host/durable ledger. Reject malformed/unbound config
- **WHEN** replaying standalone USD grants
- **THEN** use original pinned schema/authority without conversion/reset

### Requirement: Bounded automatic review recovery
Adopted low-touch SHALL count bounded automatic framing/transport retries and deterministic Cycle-1 resets separately within spend/identity/settlement/authority limits.
#### Scenario: Eligible recovery
- **WHEN** settled run has classified invalid receipt/timeout/transport failure or Cycle-1 resets correction on identical validated plan bytes
- **THEN** spend automatic allowance and reserve fresh worst case prelaunch. Keep operator review count
#### Scenario: Unsafe recovery
- **WHEN** allowance/spend exhausted, identity/validated bytes differ or settlement/classification unproved
- **THEN** stop. Reject partials

### Requirement: Review preparation deduplicates attachments
Prep SHALL omit diff/packet duplicates and report in `deduplicatedAttachments` without changing coverage or bytes.
#### Scenario: Redundant attachment
- **WHEN** candidate packet already lists attachment
- **THEN** report path. Omit duplicate bytes
#### Scenario: Distinct attachment
- **WHEN** attachment absent from candidate packet inventory
- **THEN** keep under existing validation/coverage

### Requirement: Detached reviewer workspace automation preserves independence

Preparation SHALL offer a clean detached clone outside source worktrees and shared Git metadata. It SHALL quarantine verified superseded clones by intact same-filesystem rename into unique owner-private destinations (0700 on POSIX), without recursive deletion.

#### Scenario: Detached clone

- **WHEN** automatic detached preparation is requested
- **THEN** verify workspace separation and a clean detached checkout at the candidate before exposure

#### Scenario: Superseded clone

- **WHEN** the verified superseded clone occupies the managed path `<cache>/worktrees/<change>-candidate`
- **THEN** rename it intact to `<cache>/trash/obsolete-<change>-<timestamp>-<uuid>/review-workspace` and move its ownership marker alongside as `review-workspace.json`

#### Scenario: Superseded unmanaged clone

- **WHEN** a verified superseded clone occupies an unmanaged workspace
- **THEN** rename it intact relative to the workspace parent at `openspec-trash/obsolete-<change>-<timestamp>-<uuid>` and move its marker alongside with the same unique basename and a `.json` suffix

#### Scenario: Unsafe quarantine

- **WHEN** either layout lacks proof of separation, private ownership of clone, marker or quarantine, matching workspace and detached target identity, or same-filesystem rename safety
- **THEN** stop without deleting or replacing the workspace

#### Scenario: Unowned changes

- **WHEN** the clone contains unowned changes or a recorded attachment is missing or differs from its recorded hash
- **THEN** refuse retirement and preserve the original workspace

### Requirement: Orca worker interaction qualification
Workers SHALL retain qualified Direct-CLI from Orca. Advertise Orca same-session workers only with independent process/session ID/read-only/interaction proof.
#### Scenario: Unqualified Orca
- **WHEN** Orca lacks matching interaction qualification
- **THEN** keep explicit qualified Direct-CLI. Infer no interaction/fallback from env
#### Scenario: Qualified interaction
- **WHEN** interaction separately qualified for exact host/session
- **THEN** use only within role/authority/sandbox limits

### Requirement: Settle the original macOS reviewer under the hard no-fork limit
macOS supervisor SHALL prove no-fork before executable admission and set hard limit pre-exec. Settle original child and both pipes within time/resource caps.
#### Scenario: No-fork exit
- **WHEN** original unprivileged reviewer exits with unclear Darwin group signal rights
- **THEN** verify owned child exit and pipe settlement. Never signal ID-matched groups on no-fork route
#### Scenario: No-fork timeout/cancel
- **WHEN** original child unsettled at declared stop
- **THEN** terminate only still-owned child. Keep outcome. Report settlement after reap and full capture
#### Scenario: Unproved containment/settlement
- **WHEN** creation-denial probe/hard limit fails, original child unreapable or pipes unsettled
- **THEN** refuse or leave incomplete. Permission errors cannot prove group absence if forks possible

### Requirement: AgY native-home review authentication
Direct-CLI SHALL support approved private AgY `native-home` for receipt-only review and offline/authorized live probes.
#### Scenario: Native home
- **WHEN** `agy` pins `authentication.mode` to approved private `native-home`
- **THEN** use home without exporting it or using `GEMINI_API_KEY` or `modelProvider: gemini`
#### Scenario: API key
- **WHEN** disposable API-key binding selected
- **THEN** retain Gemini provider/key requirements

### Requirement: Pinned bounded reviewer fallback
Reviewer SHALL allow pinned fallback within original grant/ledger. Verify each receipt against actual pinned packet model.
#### Scenario: Eligible upstream failure
- **WHEN** pinned `agy` primary `claude-opus-5-5-medium` proves overload/throttling/model unavailability
- **THEN** allow pinned `gemini-4-carbon-medium` retry within original reservation/packet bounds
#### Scenario: Ineligible fallback
- **WHEN** unpinned receipt model or ineligible failure
- **THEN** bar fallback or receipt

### Requirement: Approach containment limitation classification
Charter review SHALL classify read-only shell/external rehash restrictions as a declared containment limit, not a packet gap.
#### Scenario: Read-only sandbox
- **WHEN** declared read-only sandbox bars shell or external files
- **THEN** log containment without packet repair
#### Scenario: Missing input
- **WHEN** required export input missing
- **THEN** follow packet-gap rules

### Requirement: Review convergence circuit breaker
New budgets SHALL bound packets or rounds. Default guard SHALL stop after two rounds and suggest cross-family second opinion or operator Decision Card.
#### Scenario: Non-convergence
- **WHEN** findings open at configured limit
- **THEN** pause. Show findings and options
#### Scenario: Invalid guard
- **WHEN** absent/malformed/unsupported budget mode/token bound/guard
- **THEN** deny before provider contact

### Requirement: Offline review admission authoring
One offline CLI command SHALL pin retained expectation/host/ledger to existing runtime/ledger IDs, write private admission and immediately verify normally offline.
#### Scenario: Valid admission
- **WHEN** valid schema-2 limits with positive overhead and matching retained inputs
- **THEN** write 0600 `admission.json` and report normal offline verification as separate admissions
#### Scenario: Invalid inputs
- **WHEN** invalid/mismatched budget/runtime/ledger ID/custody
- **THEN** fail closed pre-grant/launch

### Requirement: Bounded whole-file review export

Direct-CLI preparation and replay SHALL seal eligible whole files through 128 KiB. Targeted fixes, impacted files, attachments and plans SHALL retain that whole-file limit. Above it, only same-path text edits to regular top-level `tests/*.mjs` files with unchanged mode SHALL use bounded diff context. The notice SHALL give the source path, byte length and digest, describe omitted unchanged content and point to the patch. The packetized patch SHALL include every changed hunk across packets.

#### Scenario: Files above 64 KiB

- **WHEN** an eligible candidate edits the workflow guide and Direct-CLI review tests with postimages above 65,536 bytes through 131,072 bytes
- **THEN** preparation and replay seal both complete files

#### Scenario: Inclusive boundary

- **WHEN** an admissible test file reaches 131,072 bytes
- **THEN** seal all bytes

#### Scenario: First excess byte

- **WHEN** a required whole file outside the exception reaches 131,073 bytes
- **THEN** fail before exposure

#### Scenario: Large test edits

- **WHEN** eligible edits at 131,073 bytes or in the 169,404 and 164,461 byte test fixtures change distant lines within budgets
- **THEN** standard preparation and execution expose all changes with context in raw or annotated mode and replay reproduces the same assignments and seals
- **AND** the notice identifies omitted unchanged content without claiming a complete source read

#### Scenario: Assigned evidence

- **WHEN** a candidate uses whole files or bounded diff context
- **THEN** preserve exact candidate custody and require whole-file reads of assigned artifacts

#### Scenario: Independent guards

- **WHEN** path, regular-file, containment, custody, full-source UTF-8, binary or secret checks fail even outside visible context
- **THEN** reject before exposure

#### Scenario: Incomplete evidence

- **WHEN** any hunk cannot fit, evidence changes on replay or independent source, aggregate export, packet, feasibility or reply limits fail
- **THEN** reject the candidate without truncating, skipping or accepting partial coverage

### Requirement: Bounded cumulative review packet allowance
Cap packets per change ledger separately from export/token/review/round limits. Signed extensions SHALL pin plan/ledger, exact verified integrated policy, base caps and integrated ceiling.
#### Scenario: Default multi-packet rounds
- **WHEN** fresh integrated ledger at shipped defaults reserves 1 charter then 5 and 6 candidate packets
- **THEN** admit all three without packet overrides/extensions or other cap changes
#### Scenario: Signed extension
- GIVEN the change has exhausted only its base cumulative packet allowance
- **WHEN** valid signed increase fits integrated ceiling
- **THEN** reserve on same ledger without reset. Enforce extension cap. Replay adds nothing
#### Scenario: Invalid extension
- **WHEN** over ceiling, stale, replayed, unsigned, altered or wrong plan/ledger
- **THEN** deny increase
#### Scenario: Different policy
- **WHEN** valid signature binds another policy revision despite identical base caps/ceiling
- **THEN** reject before ledger increase

### Requirement: Resolved identity for cross-shell admission
Admission SHALL pin resolved trusted tools and applicable config/runtime roots. Keep prior evidence replayable offline.
#### Scenario: Equivalent shells
- **WHEN** prep/admission PATH order differs but trusted tools/roots resolve identically
- **THEN** disregard order alone
#### Scenario: Environment drift
- **WHEN** resolved tools/config/runtime identity drifts
- **THEN** deny mismatched admission

### Requirement: Verified bounded Git object reads for review exports
Direct-CLI prep/replay SHALL bound and verify Git reads. Keep export bytes, revision/lineage checks and custody. Check batch ID/type/size/content/framing per object. Reuse immutable data strictly within invocation, verified repo/store, format and exact revision/tree. Recheck mutable repo/filesystem state.
#### Scenario: Cross-host equivalence
- **WHEN** reading pinned eligible candidate plan/patch/preimages/postimages/fix evidence
- **THEN** batching/reuse preserve individual verified bytes, packet membership, hashes and replay
#### Scenario: Invalid Git output
- **WHEN** missing/wrong-type/oversized objects or mismatched/reordered/truncated/corrupt/trailing batch data
- **THEN** fail pre-exposure. No fallback admission
#### Scenario: Mutable state
- **WHEN** topology/replace refs/grafts/alternates/attributes/index/sealed files change on repeat
- **THEN** recheck safety/custody, bar forbidden topology and recompute attribute-sensitive diff bytes unless reuse proved

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging standalone reviewer and orchestration bundle
- **THEN** apply the common 150-file and 120,000-byte script ceilings and the same skill byte and line checks as for source
- **AND** both keep all public CLI entrypoints and byte-identical shared delivery modules
#### Scenario: Check reviewer source headroom
- **WHEN** the candidate gate measures reviewer `SKILL.md`
- **THEN** warn from 20,400 bytes and at 500 lines, fail above 24,000 bytes or 500 lines and impose no character quota on the entry file or the Herdr section. A missing required Herdr section still fails

### Requirement: Windows reviewer launch paths

Worktree launcher and native supervisor SHALL handle Windows cwd and client paths identically.

#### Scenario: Select a Windows working directory

- **WHEN** selecting Windows cwd
- **THEN** keep paths under 259 characters plain and use extended form for longer drive/UNC paths

#### Scenario: Preserve a Windows batch executable

- **WHEN** Windows executable ends in CMD/BAT extension plus optional periods or whitespace
- **THEN** pass plain path as spelled

### Requirement: Include both lenses in the existing planning packet

The reviewer SHALL receive Zoom-Out and Comprehension instructions together in each new approach packet. Each new approach launch SHALL record `planningRubric` as `lenses-v1`. The system SHALL preserve the original prompt bytes when replaying earlier launches.

#### Scenario: New approach review

- **WHEN** the reviewer receives a planning packet
- **THEN** both lenses use the same files, session, receipt and review budget

#### Scenario: Hermes or Pi planning review

- **WHEN** Hermes or Pi reviews a new approach packet
- **THEN** launch evidence identifies the rubric and older attempts replay with their original file inventory

#### Scenario: Replay an earlier launch

- **WHEN** a retained launch predates the rubric
- **THEN** Direct-CLI checks the original invocation digest without adding either lens

#### Scenario: Candidate review

- **WHEN** the reviewer receives a code candidate
- **THEN** the prompt and receipt contract remain unchanged

### Requirement: Windows native help settlement evidence

The reviewer SHALL use the pending adapter only for Windows metadata probes. It SHALL require complete Job evidence, settled pipes and a zero exit before accepting help. Supervisor failures SHALL retain bounded structured diagnostics without disclosing reviewer input or credentials.

#### Scenario: Native metadata probe
- **WHEN** `observeDirectRuntime` checks `--version`, `--help` or the conditional `--max-turns` parser on Windows
- **THEN** it selects the pending adapter with `metadata: true`

#### Scenario: Initial supervisor probe or packet execution
- **WHEN** `observeSupervisor` checks the supervisor or `runDirectPacket` launches a review packet on Windows
- **THEN** the shared byte-identical `review-direct-supervisor.py` runs directly without the metadata adapter and fails closed on incomplete Job evidence

#### Scenario: Job membership changes during enumeration
- **WHEN** a capped or partial enumeration occurs during leader exit in a Windows metadata probe
- **THEN** the supervisor keeps the tree pending within existing deadlines and accepts settlement only after complete evidence rules out live descendants

#### Scenario: Uncertainty persists
- **WHEN** the supervisor cannot establish settlement within its bounds
- **THEN** help fails closed and existing tree termination and capture limits remain enforced

#### Scenario: Helper fails
- **WHEN** the helper fails to start, exits unsuccessfully, exceeds its watchdog or emits invalid output
- **THEN** the caller receives supervisor-failed with false quiescence and a bounded cause including available helper status and safe error detail

### Requirement: Independent USD failover accounting

Paid review SHALL require positive decimal limits precise to millionths of USD with 0 < maxBudgetUsd <= 10 and maxBudgetUsd <= maxRunUsd <= maxChangeUsd <= 25. Explicit and automatic runs SHALL share one change balance.

#### Scenario: Reserve and settle exactly once
- **WHEN** a packet qualifies for paid review
- **THEN** atomically reserve maxBudgetUsd against both aggregate limits before accessing credentials or launching. Reject missing, invalid or exhausted limits
- **AND** settle proven billed USD even under token accounting, retaining the full reservation on uncertainty without duplicate debit or relaunch on retry

#### Scenario: Independent history
- **WHEN** paid activity occurs
- **THEN** anchor ordered sibling records under the verified ledger root and bind their cumulative commitment into the immutable primary settlement and next admission
- **AND** keep paid launches and telemetry outside primary accounting. Leave the change identity anchor unchanged and avoid failover ledger access for free-only hosts

#### Scenario: Lost or inconsistent custody
- **WHEN** a record, pair, directory or anchor is missing, replaced, truncated or rolled back, or a concurrent or interrupted update cannot be verified
- **THEN** block further spending and reject unverifiable replay even after admission regeneration. Never restore consumed authority by changing host or retrying

### Requirement: Independent recovery assessment and phase admission
Recovery SHALL require a fresh qualified read-only reviewer from another model family than the author or implementer, independent of prior sessions. Verify disclosure and launch authority, containment, runtime pin and complete sealed inputs before accepting a recorded assessment of approach soundness, remedy feasibility and safety of each requested delay.

#### Scenario: Assessment at a held round limit
- **WHEN** both ordinary phase rounds and the shared review count are exhausted
- **THEN** require explicit disclosure and a separate single-use operator grant to inspect the exact held inputs, applicable rules, findings and history. Charge a dedicated assessment counter once without changing either ordinary counter or prior charges.
- **AND** reserve before launch and settle actual usage under unchanged time, spend, token and packet limits. Retain uncertain charges and refuse replay or insufficient capacity.
- **AND** refuse recovery on incomplete coverage, disagreement, adverse assessment, family mismatch or unverified authority. Endorsement supplies neither a grant nor review credit.

#### Scenario: Explicit phase increments
- **WHEN** an authenticated operator selects positive safe integer additions for named phase counters under verified recovery policy
- **THEN** increase only those effective ceilings once, checking sums for overflow and honoring narrower outstanding restrictions
- **AND** preserve review count unless specifically covered, all packet, retry, token, USD and time limits, and previous reservations and settlements

#### Scenario: Selected proof
- **WHEN** replaying a complete findings receipt with an eligible disposition
- **THEN** verify original coverage, verdict and identity under the selected proof protocol and return a distinct conditional result with open IDs
- **AND** reject missing evidence, unsupported protocols or an attempted clean substitution

### Requirement: Bounded settlement of direct runtime metadata probes

Direct runtime observation SHALL allow a successful help or version leader's transient descendants to settle naturally within a single window of at most 250 ms, capped by the original probe deadline. Only a metadata probe with exit code zero qualifies for this added grace. The supervisor SHALL retain custody, enforce capture limits and require verified tree and pipe quiescence.

#### Scenario: Transient interop helper
- **WHEN** a Linux metadata leader reports valid help or version output, exits zero and a helper exits naturally (or terminates from `SIGPIPE` after the leader closes its internal pipe) about 50 ms later within both limits
- **THEN** the supervisor reports `outcome=exit`, code zero and `quiescent=true` after reaping the tree and draining streams
- **AND** observation still checks the version and required flags

#### Scenario: Descendant exceeds the window
- **WHEN** a descendant remains alive at grace expiry before the probe deadline, or terminates from a non-`SIGPIPE` signal such as `SIGKILL`, even outside the original process group
- **THEN** the supervisor reports `surviving-descendants`, terminates and reaps the tree and rejects the observation even when cleanup proves quiescence

#### Scenario: Earlier failure
- **WHEN** the original timeout, cancellation or capture quota intervenes during settlement
- **THEN** the supervisor preserves that failure and cleans up without extending the deadline or accepting partial evidence

#### Scenario: No new grace for other launches
- **WHEN** a Linux review packet, supervisor self-test, parser check or failed metadata leader leaves a live child
- **THEN** the subreaper applies zero grace, rejects the surviving tree and reaps it
- **AND** the parser check still requires its expected nonzero status and diagnostic when settled

#### Scenario: Native platform safeguards
- **WHEN** observation runs under macOS noFork or the Windows metadata adapter
- **THEN** the macOS process creation restriction remains enforced and Windows still requires complete Job enumeration and settled streams within existing limits
- **AND** full review containment and receipt admission remain unchanged on every platform
