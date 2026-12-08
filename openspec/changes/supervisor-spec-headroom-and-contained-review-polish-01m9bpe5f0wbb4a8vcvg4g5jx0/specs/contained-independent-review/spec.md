## MODIFIED Requirements

### Requirement: Exact data-only review requests

A versioned request SHALL bind the manifest, fresh independent session, and exact plan or candidate. Only trusted local binding selects the executable and effective settings.
#### Scenario: Prepare/check
- **WHEN** preparing/checking candidate, closure or charter-bound approach review
- **THEN** offline, check diff, exact base/plan/candidate IDs, assignments, approved gates/attachments. For approach, instead check full plan inventory, pinned charter, packet and ledger
#### Scenario: Unsafe export
- **WHEN** input is invalid, stale, unapproved, suspect, symlinked or unsafe
- **THEN** stop before launch; report failure without leaking suspect bytes
#### Scenario: Oversized diff
- **WHEN** input exceeds one packet
- **THEN** cover every diff entry and required file; missing/failed/inconsistent packets bar acceptance
#### Scenario: Request authority
- **WHEN** content names commands, args, credentials, env, access overrides or unrelated paths
- **THEN** reject invalid requests; use admitted data under trusted settings

### Requirement: Sealed and independently verifiable handovers

The reviewer SHALL publish raw capture separately from immutable no-clobber `report.md`, `result.json` and `status.json` outside checkout. Offline `--verify` SHALL check independently pinned identity and hashes before delivery use.
#### Scenario: Native verdict
- **WHEN** candidate or approach review completes
- **THEN** keep literal verdict, receipt and target; distinguish process completion, findings and acceptance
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

Prep and replay SHALL recognize only verified record-only moves, retaining raw frozen identity, normalized digest and exact candidate.
#### Scenario: Byte-identical archive
- **WHEN** all active planning, including admitted custom artifacts, moves byte- and mode-identically to one canonical dated archive
- **THEN** use actual closure diff, SHA and moved inventory for `--prepare`, `--check`, `--mode candidate` and `--verify`. Preserve reviewed-task normalization
#### Scenario: Ambiguous or changed archive
- **WHEN** ambiguous/unsafe move, changed/mixed planning, added/omitted inputs or out-of-scope source/spec edits
- **THEN** stop before launch. Keep original identity, predecessor, digest and candidate

### Requirement: Actual review spend settlement
New token budgets SHALL log run/change usage in the durable ledger and handle missing telemetry conservatively within bounds. Unlimited omits token/USD caps but keeps deterministic loop guards. Frozen USD reviews retain accounting/replay pins.
#### Scenario: Budget preflight
- **WHEN** provable run bound exceeds either remaining token limit
- **THEN** launch no packets
#### Scenario: Verified usage
- **WHEN** settled run proves input, output and reasoning-token usage
- **THEN** count each token once; retain provenance; prevent resettlement
#### Scenario: Invalid telemetry
- **WHEN** required telemetry is absent
- **THEN** hold the conservative reservation against the same change cap across runs, including after circuit-breaker stops. Report no measured usage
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
- **THEN** bind versioned token/unlimited budget, caps, exact request, host and durable ledger; reject malformed/unbound config
- **WHEN** replaying an existing standalone USD grant
- **THEN** verify under original pinned schema and authority without conversion/reset
