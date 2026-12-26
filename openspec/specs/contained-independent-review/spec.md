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
Live Claude/Codex/Pi SHALL use approved normal host auth. Grok Level 1 SHALL support native auth or explicit XAI_API_KEY. Never export/output auth paths, credentials or private config. Check metadata credential-free. Bind runtime controls independently.
#### Scenario: Host profile
- **WHEN** supported pinned client has approved host login but no shell key
- **THEN** use native home or supported auth path in fresh sessions with read-only/ambient tooling/workspace/settlement controls
- **AND** Claude Level 2 OAuth bars ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN and needs structured whole-file reads
#### Scenario: Auth and role boundaries
- **WHEN** qualified Level 1 Grok uses a key
- **THEN** allow XAI_API_KEY with required controls, bounded disposable profile and no arbitrary config. Keep others' required disposable profiles/approved auth. Bar Hermes/hermes-dev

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
Higher concurrency SHALL qualify each value separately for pinned host, rate limits, containment and reservations.
#### Scenario: Select concurrency
- **WHEN** concurrency is set to 3–5
- **THEN** demand exact host qualification, bounded reservations and process isolation or fail unless separately admitted lower qualified setting applies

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
Prep SHALL offer clean detached clone outside target worktree and quarantine superseded clones without recursive deletion.
#### Scenario: Detached clone
- **WHEN** automatic detached prep requested
- **THEN** prove clean detached clone and workspace separation pre-exposure
#### Scenario: Superseded clone
- **WHEN** identified obsolete clone qualifies for same-filesystem retirement
- **THEN** rename intact into private 0700 `openspec-trash/obsolete-<change>-<timestamp>-*` quarantine
#### Scenario: Unsafe quarantine
- **WHEN** separation/ownership/same-filesystem rename safety unproved
- **THEN** stop without deleting/replacing workspace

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
Direct-CLI prep/replay SHALL seal whole files ≤131,072 bytes. Keep path/secret scans, exact candidate custody and independent aggregate export/packet/feasibility/reply limits.
#### Scenario: Files above 64 KiB
- **WHEN** eligible candidate edits workflow guide and Direct-CLI review tests with exact postimages >65,536 and ≤131,072 bytes
- **THEN** prepare/replay both complete seals
#### Scenario: Inclusive boundary
- **WHEN** admissible at 131,072 bytes
- **THEN** seal all bytes
#### Scenario: First excess byte
- **WHEN** file reaches 131,073 bytes
- **THEN** fail before exposure
#### Scenario: Independent guards
- **WHEN** in-bound file fails path/secret/aggregate/packet feasibility/custody checks
- **THEN** reject before exposure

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
- **THEN** cap reviewer at 60 files, each script at 50,000 bytes (warn at 46,000) and `SKILL.md` at 5,800 characters
- **AND** both keep all public CLI entrypoints and byte-identical shared delivery modules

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
