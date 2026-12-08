## MODIFIED Requirements

### Requirement: Exact data-only review requests

A versioned request SHALL bind the manifest, fresh independent session, and exact plan or candidate. Only trusted local binding selects the executable and effective settings.
#### Scenario: Prepare/check
- WHEN preparing or checking a candidate, closure or charter-bound approach review
- THEN verify the diff, exact base/plan/candidate IDs, assignments and approved gates/attachments offline. For approach review verify the full plan inventory, pinned charter, packet and retained ledger instead
#### Scenario: Unsafe export
- WHEN input is invalid, stale, unapproved, suspect, symlinked or unsafe
- THEN stop before launch and report the failed check without leaking suspect bytes
#### Scenario: Oversized diff
- WHEN inputs exceed one packet
- THEN account for every diff entry and required file in bounded packets. Missing, failed or inconsistent packets bar acceptance
#### Scenario: Request authority
- WHEN content names commands, arguments, credentials, environment, access overrides or unrelated paths
- THEN reject invalid requests and treat admitted content as data within the trusted export and settings

### Requirement: Sealed and independently verifiable handovers

The reviewer SHALL publish raw capture separately from immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Offline `--verify` SHALL check independently pinned identity and hashes before delivery use.
#### Scenario: Native verdict
- WHEN candidate or approach review completes
- THEN retain the literal verdict, mode-specific receipt and target. Distinguish process completion, findings and acceptance
- AND reject stale, partial, altered or contradictory results. Exit status and absent findings cannot imply a clean verdict
#### Scenario: Malformed approach retry
- WHEN a verified approach receipt is malformed and the same-binding retry is unused
- THEN keep it outside the charter-v1 ledger and allow one fresh bounded retry of identical inputs at zero correction cost
- AND stop after a second failure. Packet-gap repair needs a separate charter decision

### Requirement: Bounded safe worker capture

Adapters SHALL bound time and streams, verify required tree quiescence and protect evidence from clobbering.
#### Scenario: Deadline or quota
- WHEN descendants outlive the leader, a deadline expires or either quota is exceeded
- THEN bound capture and distinguish native and supervisor outcomes. Require termination or non-writing proof for completion or replacement
#### Scenario: Transport/publisher rejection
- WHEN a destination is unsafe, aliased, symlinked, nonregular or pre-existing, or capture is invalid or oversized
- THEN fail without altering another file or publishing admissible success

### Requirement: Sealed candidate receipt rejection

Identity or schema failure SHALL seal a packet-specific `receipt-invalid` with retained capture.
#### Scenario: SHA mismatch after reads
- WHEN a fully read candidate packet returns a receipt with the wrong SHA
- THEN seal the packet rejection with report and raw capture, and stop further packets
- AND replay the rejection offline against identical request and export without reconstruction errors or candidate admission

### Requirement: Verified planning-path relocation for record-only closure

Prep and replay SHALL recognize only verified record-only moves, retaining raw frozen identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- WHEN all active planning, including admitted custom artifacts, moves to one canonical dated archive path with unchanged bytes and modes
- THEN `--prepare`, `--check`, `--mode candidate` and `--verify` use the actual closure diff and SHA with the moved inventory. Keep reviewed task ticks under existing normalization
#### Scenario: Ambiguous or changed archive
- WHEN the move is ambiguous, unsafe, changes or mixes planning, adds or omits inputs, or includes out-of-scope source/spec edits
- THEN stop before launch and preserve the original identity, predecessor, digest and candidate

### Requirement: Offline review packet feasibility

Before exposure, the reviewer SHALL verify trusted settings and packet feasibility offline against native turn, time and evidence bounds.
#### Scenario: Packet boundary
- WHEN a whole-file audit has a native turn cap
- THEN fit the audit plus the pinned ten-turn reserve
#### Scenario: Invalid budget or size
- WHEN independently pinned settings or limits are absent, mismatched or too small
- THEN report the offending packet and bound without dropping required inputs or contacting the provider

### Requirement: Trusted host binding before paid automatic exposure

Before billing, verify the external host config SHA-256 and durable reservation for the exact phase, input and effective settings. The bound SHALL cover every session and probe. Other runs need applicable separate authority.
#### Scenario: Missing launch binding
- WHEN the host pin or reservation is missing, mismatched, stale or redeemed
- THEN refuse provider contact, retain authority mode and exclude host settings and accounting from packets

### Requirement: Packet-scoped acceptance and finding paths

Prompts SHALL bind file criteria and canonical repo-relative citations to assigned packets. Out-of-packet notes warn without qualifying as in-scope findings or supporting zero-waiver acceptance.
#### Scenario: Correction context
- WHEN file-specific correction criteria span packets
- THEN bind each criterion to its packet offline and keep common criteria in every packet
#### Scenario: Unassigned finding path
- WHEN a path is unrelated or assigned elsewhere
- THEN warn, continue eligible packets and require evidenced resolution before acceptance
#### Scenario: Open cross-packet finding
- WHEN packet A flags a file assigned to packet B and packet B leaves it open
- THEN finish eligible packets and block aggregate acceptance until independently verified fix or independently evidenced, reasoned unfounded disposition
#### Scenario: Invalid citation
- WHEN a path is absolute or aliased by traversal, or receipt identity is malformed
- THEN reject the finding and evidence under existing integrity and containment rules

### Requirement: Bounded inter-packet pacing and private diagnostics

Paid review SHALL reserve budget durably before launch and retain qualified concurrency, optional `interPacketDelayMs` and private sanitized diagnostics.
#### Scenario: Serial pacing
- WHEN concurrency is absent or 1
- THEN pace starts after settlement and skip the delay for a single packet
#### Scenario: Pinned concurrency
- WHEN multiple authorized packets run
- THEN pace starts within deadlines and reservations, cap concurrency and bind each result to its packet
- AND on failure or cancellation, stop launches, settle siblings, keep diagnostics private and deny partial acceptance. Exact retries need separate admission
#### Scenario: Invalid config/isolation
- WHEN settings exceed their bounds or isolation is unproved
- THEN refuse launch. A separately admitted serial run must match its settings
#### Scenario: Upstream refusal
- WHEN the CLI reports rate limits, overload or auth refusal
- THEN retain a bounded class without raw bodies, headers or credentials

### Requirement: Bounded reviewer timeout configuration

Each invocation SHALL bound wall time and prove tree settlement. `timeoutMs` defaults to 300000, caps at 600000 and yields to tighter deadlines.
#### Scenario: Timeout bounds
- WHEN setup or runtime validates a timeout
- THEN accept the default and valid pins through 600000 within enclosing limits and reject higher values
#### Scenario: Surviving descendants
- WHEN stopped, expired or left with descendants after leader exit
- THEN settle the original tree, recheck the worktree and retain the bounded outcome. Unproved settlement bars acceptance and replacement

### Requirement: Direct CLI reviewer sessions

Independent review SHALL default to fresh noninteractive installed CLI sessions on Linux, Windows and macOS, with normal host auth, a trusted adapter and a manifest-verified disposable packet workspace outside the repo.
#### Scenario: CLI dispatch
- WHEN authorized settings select `claude`, `codex`, `grok`, `pi`, `hermes`, `opencode`, `kilo` or `agy`
- THEN map the model and supported effort to one fresh read-only session per packet. Exclude prior state, live checkout inputs, auth clones and relays
- AND block unknown settings, unavailable invocation or mismatched session without client/model fallback
#### Scenario: Worktree readback
- WHEN launching against verified assigned export copies
- THEN capture actual HEAD and full Git status before launch and after settlement. Check tracked, staged and untracked state against preflight
- AND reject drift, missing observations, export changes or incomplete postflight on any outcome. Retain diagnostics and operator files

### Requirement: Strict offline review receipt replay

Offline `--verify` SHALL verify one sealed receipt per assigned packet against independently pinned identity, content, disposition and integrated-parent proof. Default to whole-file.
#### Scenario: Complete receipt
- WHEN a fresh settled session ends with one valid five-line receipt between `BEGIN_REVIEW_RECEIPT` and `END_REVIEW_RECEIPT`
- THEN allow preceding prose and verify exact candidate or raw plan identity, packet paths/digests, session, coverage and findings
- AND require paired structured reads reproducing every assigned byte for whole-file proof. Receipt-only needs verified integrated policy and zero unresolved findings or waivers. Standalone keeps whole-file proof
#### Scenario: Adverse output
- WHEN a frame is missing, repeated, malformed, truncated, ambiguous, stale or followed by text, or contains unsafe paths or inconsistent verdict/findings
- THEN reject offline without network or profile access. Reject drift, unverified settlement, dirty postflight, missing packets and unproved coverage. In versioned candidate replay, warn on canonical unassigned citations as unresolved

### Requirement: Integrated review proof level selection

Receipt-only SHALL require explicit selection by the verified integrated parent. Default to whole-file and keep frozen proof interpretation.
#### Scenario: Receipt-only admission
- WHEN the original parent selects Level 1 (`receipt-only`) and fresh verified receipts cover every packet
- THEN allow approach, candidate, finish and closure upon verified identity, integrity, gates, authority and zero-waiver checks. Require exact native runtime and host qualification for supported adapters
#### Scenario: Standalone replay
- WHEN an exact single-run grant permits a standalone versioned candidate
- THEN verify whole-file proof against independent expectation, retained status, complete receipts and structured reads
#### Scenario: Whole-file proof
- WHEN the verified parent selects Level 2 (`whole-file-read`) or uses the original strict default
- THEN require paired structured reads matching every assigned byte. Reject detectably unsupported launches. Keep proof during replay and recovery
#### Scenario: Invalid proof selection
- WHEN proof is unknown, duplicate, unverified, inconsistent or introduced only by candidate, caller or host config
- THEN block admission without weakening proof. Replay legacy evidence with its original policy, schema and verifier pin

### Requirement: Review proof provenance through protected finish

Newly governed status, finish readiness and closeout `evidence/receipt.json` SHALL retain sealed original-parent proof.
#### Scenario: Proof provenance
- WHEN review is accepted for the exact approved identity
- THEN retain `proofLevel` (`receipt-only` or `whole-file-read`), reviewed identity, seal and decision references
- AND preserve reviewed SHA, exact final HEAD, ancestry, gates and proof through task-only and eligible PR-fix lineage. Closure keeps its own exact review
#### Scenario: Unsupported provenance
- WHEN governed proof is absent, altered, weaker or inconsistent with retained evidence
- THEN reject admission or replay. Level 1 completion neither claims whole-file evidence nor waives findings

### Requirement: Reviewer package headroom

The reviewer package SHALL retain space below the distribution limits.
#### Scenario: Package inventory
- **WHEN** packaging the standalone reviewer and its orchestration bundle
- **THEN** the reviewer inventory has at most 42 files against the 50-file distribution cap
- **AND** every script is under 46,000 bytes and at most 41,500 bytes for headroom
- **AND** `SKILL.md` is at most 5,800 characters
- **AND** both packages retain all public CLI entrypoints and byte-identical shared delivery modules
