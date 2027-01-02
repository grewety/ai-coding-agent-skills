## ADDED Requirements

### Requirement: Deliver opaque concurrence notices
Supervisor and Stall-Guard SHALL restrict external sends to enrolled, pending, unexpired scope-drift, cap-exhaustion, security-disposition and governance-stop cards. Delivery SHALL grant no authority.

#### Scenario: Explicit or automatic dispatch
- **WHEN** a caller requests webhook or Hermes delivery
- **THEN** require pushEnrolled true and an exact live grant-pinned transport, kind, channelBinding and responderBinding match immediately before claim
- **AND** reject legacy or stale routes without attempting delivery or changing existing reply and cancel checks

#### Scenario: Gateway or injected delivery
- **WHEN** any external route receives a card
- **THEN** send only schemaVersion 1, cardId, projectDigest and changeDigest (first 12 SHA-256 hex digits each), gateType, status, createdAt, expiresAt, channelKind and options containing only code, recommended and outcome
- **AND** use null for missing expiry and outcome, keep enrollment and push state private even in local displays and require both matching 64-hex bindings for forwarded replies

#### Scenario: Destination selection
- **WHEN** selecting a webhook or runtime Hermes gateway
- **THEN** match the canonical URL digest, allow HTTPS or loopback HTTP only and prefer DECISION_GATE_HERMES_WEBHOOK over DECISION_GATE_HERMES_TARGET
- **AND** leave unconfigured or target-only runtime routes unclaimed. For injected Hermes require a matching immutable platform ID and target digest before claim
- **AND** The immutable destination syntax `^(?:telegram:-?\d+|discord:\d+|slack:[CGD][A-Z0-9]{8,24})$` always applies to injected Hermes sends, and `card.channel.kind === "cli"` waives only the prefix-to-kind equality check (`telegram:` / `discord:` / `slack:`).

#### Scenario: Receipt validation
- **WHEN** posting once without redirects under a 10 second deadline
- **THEN** require 2xx and at most 16 KiB, rejecting malformed nonempty JSON, skipped true and ok false as transport-failed
- **AND** For every nonempty 2xx body from either webhook or Hermes gateway, require a plain JSON object satisfying `typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)` before checking receipt fields. Treat null, arrays and bare scalars as `transport-failed`.
- **AND** accept empty bodies only for generic webhooks. Hermes requires JSON with ok true or a truthy message_id and rejects explicit ok false even with a message_id

### Requirement: Serialize external delivery attempts
The private ledger SHALL permit at most one external attempt per card across all callers.

#### Scenario: Concurrent dispatch and settlement
- **WHEN** local checks pass and no attempt exists
- **THEN** atomically claim under lock and charge 256 bytes per active claim on every write through resolution or cancellation
- **AND** release all ledger and tick locks before I/O, finalize sent or failed with bounded lock retries and release only that completion reserve. Never resend claimed, sent or failed cards

#### Scenario: Interrupted delivery
- **WHEN** any reconciliation or explicit dispatch starts, even without a route or environment
- **THEN** first sweep every card under lock and fail claims older than 60000 ms with abandoned-claim-unknown regardless of decision status or expiry, releasing their reserves without resend

#### Scenario: Patrol completes a row
- **WHEN** interactive patrol or a child tick ends, a row is held, controls pause or exhaust work, or checks throw
- **THEN** reconcile independently after lock release with verified private custody and watchdog environment, including holds created this pass
- **AND** expose sanitized pushAlertError in row and summary without changing recovery observation identity or local alerts

#### Scenario: A custom host stalls during patrol reconciliation
- **WHEN** a row needs externalPush from runner-host.mjs
- **THEN** use the same verified Node child probe as the tick with stripped environment, bounded output and a hard 2000 ms timeout
- **AND** on timeout or failure report pushAlertError, preserve the hold and local attention, skip the claim and continue processing subsequent rows
