---
metadata_version: 1
artifact: design
change: review-candidate-claude-api-key-fallback-01mb3w49mrs7e5crhdvekx6a4r
---
# Design

## Context

The current adapter pins one AgY model pair and derives its fallback runtime from the primary. Delivery estimates duplicate that restriction. The runtime classifies upstream text and selects either token or cost telemetry. Neither a text classification nor a derived runtime can justify billing a different account. Existing planning readers enumerate a closed change directory and validate at most two free launches.

## Goals / Non-Goals

Keep the free path first, show operators maximum exposure and make every charged transition independently replayable. Preserve historical proof formats and schema 3 environment behavior. Exclude second opinions, cross-critique and standalone probes from paid review. Leave both low-touch-policy copies, policy-context and operator-planning unchanged.

## Decisions

### One host interpretation

Share closed field validation in byte-identical agent-role-config and agent-role-adapters across both packages. Have directReviewHost, delivery-status reviewEstimate, protected-finish and local-harness validate extensions before stripping them for core validation. Reject unknown fields and mixed accounting. Enforce policy.fallbackAllowed === true for either extension in preflight before admission, reservation, credential access or launch. Require !config.apiKeyFailover in cross-critique and reject paid hosts in direct worktree probes before resolving authentication.

For schemaVersion 4 Claude host OAuth use either or both optional stages in fixed order.

| Stage | Required binding |
| --- | --- |
| fallbackReviewer | $0 agy, approved model and optional reasoningEffort, authentication.mode native-home with separate absolute home, receipt-only proof, nativeQualification and command-denial probes |
| apiKeyFailover | client claude, model, optional reasoningEffort, authentication.mode api-key with absolute envFile, maxBudgetUsd, maxRunUsd and maxChangeUsd |

Parse positive decimals exactly to millionths, rejecting excess precision, unsafe values, omissions and order violations. Enforce invocation ≤ $10 and invocation ≤ run ≤ change ≤ $25. For N packets pass only N × (fallbackReviewer ? 2 : 1) to reviewTokenReservation on these paths. Add N to maximum invocations when paid is configured. Report estimatedFailoverUsd = min(N × maxBudgetUsd, maxRunUsd, maxChangeUsd). Estimates confer no authority.

Keep configurationSha256 over all original host bytes including the locator. Recheck the pin before use. Pin separate expect.json entries and qualifications by stage, including client, model, effort, authenticationMode, proofLevel, maxBudgetUsd, executable digest, version and capabilities. Require observeDirectRuntime() to confirm --max-budget-usd without credentials. Preserve exact free token qualification. Never derive paid qualification from OAuth or AgY. Admission checks freshness against retained sessions and replay checks all session identities.

### Two distinct transition decisions

After reap, full capture and quiescence, require unsuccessful exit (code > 0) or a bounded terminal quota failure even at exit zero. Reject cancellation, malformed input, forbidden activity, success anywhere, auth errors and overage continuation. For Claude to free AgY accept settled 429, 529 or verified quota. Keep model-unavailable exclusive to the existing AgY pair. Stop on success. Never skip a configured free stage.

For payment independently require authenticated structured proof from **every** preceding free stage. In review-direct-supervisor and review-stream-audit project verified frames before advisory filtering. Bind the following closed failureEvidence fields to sanitized frame facts, ordered packet outcome, request, invocation, runtime, session, exit and receipt hashes.

| client | source | eventType | reasonCode |
| --- | --- | --- | --- |
| claude | stream-json | rate_limit_result | quota_exhausted |
| agy | agy-json | error_frame or result_error | rate_limited |

- Claude uses --output-format stream-json (claude-read). Match caller session, model and normalized cwd. Require rate_limit_event status rejected followed by terminal result is_error true without success subtype. Reject isUsingOverage with allowed or allowed_warning per readonly-review-verdict.
- AgY uses --input-format stream-json --output-format stream-json --continue=false --conversation= (agy-json). Require first.event init, first.init.model and first.init.cwd. Match the top-level first.conversation_id UUID to the terminal frame as fresh nativeSession distinct from launch.session. Require terminal error.code 429 or status RESOURCE_EXHAUSTED, or result.status other than SUCCESS with structured quota or 429 metadata.

Normalize verified cwd to "/review" for replay. Recompute eligibility from sealed sanitized facts and compare the typed projection and hashes in review-direct-receipt. Reject reordered attempts, fabrication even with plausible surrounding metadata, unsupported events and raw stderr alone. A first 529 permanently bars payment even after AgY 429. Keep legacy verification isolated from new spend decisions.

### Independent custody and restart behavior

Use protectedLedger() at admission.ledger. Keep .change-<hash>.json exactly { change, identity }, admission.json immutable per run and the primary inventory limited to existing schema 1/2 reservation and settlement names. Keep paid telemetry and launches out of primary settlement arrays so chargedTokens() sees only free attempts. Free-only runs leave sibling storage alone.

1. For paid-capable admission validate prior primary settlements in validateSettlement and pin the latest failoverCommitment into admission. Derive changeHash from stable change identity independent of host, runId from the original authorized run and reservation ID from run, attempt, packet and request. Retries reuse IDs. Bind records to change, attempt, packet, requestSha256, configurationSha256, runId and all three caps. A changed locator invalidates the current pin and cannot reset cumulative charges on readmission.
2. Serialize under .direct-review-<hash> with owner-private no-follow lock and records. Verify directory identity, ordered digest chain in .failover-<hash> and .failover-anchor-<hash>.json against the last committed prefix and active run evidence. Reconcile outstanding primary reservations before accepting an empty history. Block ambiguous first-use, stale locks and unfinished runs. Never recreate missing state as a recovery shortcut.
3. Recheck run and change balances including pending holds under lock. Append the full reservation and durably publish the anchor by atomic replacement before any key access. Bind the new head to the active packet evidence before launch. Advance sequence and failoverLedgerDigest on each record. Track cumulative reserved and settled totals and committedSpendMicros with each unresolved hold counted once. Only a proven final charge may release its unused difference.
4. Use extractCostTelemetry() on paid output even with tokenAccounting active. Record one settlement for proven billed USD. Keep the full hold for missing, partial or uncertain telemetry and block inconsistent charges. Identical retries return the retained result. Conflicting duplicates or uncertain launches block relaunch.
5. Seal the verified head, identities, cumulative totals and sequence as immutable failoverCommitment inside settlement-*.json. Replay each prefix against its own settlement and check the current tail independently of regenerated admission. Reject missing pairs, replacements, truncation, anchor divergence or joint rollback. An interruption between writes leaves a blocked hold until custody is proved.

### Disposable credentials

For schema 4 OAuth and failover configurations strip ANTHROPIC_API_KEY and ANTHROPIC_AUTH_TOKEN even without authentication.home from free launches, probes and unrelated children. During --prepare, --check and --admit perform lexical separation only against checkExportHostPaths protectedRoots. Never stat or open envFile during these phases, either probe or --verify.

After reservation recheck containment outside repository, export and evidence roots. Reject ancestor links and reparse points, open with O_NOFOLLOW or equivalent verified protection, compare identities and check the descriptor before bounded reading. Require regular file, nlink === 1, owner match, at most 16 KiB, POSIX 0600 or privatePath owner-private Windows NTFS ACL. Fail closed if protection cannot be verified. Parse one literal ANTHROPIC_API_KEY assignment without evaluation, duplicates, extra variables or shell syntax. Supply only to the disposable paid child with --max-budget-usd, clean home and no OAuth directories, auth token, provider URL or overrides. Discard child state. Exclude path, value and individual hashes from environmentRootsSha256, expectations, exports, receipts, handovers and error output. Retain only the opaque whole-host pin.

## Risks / Trade-offs

Failing closed may strand a reservation after a crash. Test competing packets, stale locks, interrupted writes, duplicate settlement, explicit versus automatic exhaustion, individual and paired deletion, joint rollback and regenerated admission. Trust retained immutable primary evidence. Loss of that independent history requires a custody stop.

Use synthetic native streams for both successful paid topologies and free-only success. Delete the file before offline verification, check actual cost and subsequent policy-context and operator-planning readback. Count filesystem accesses across denied paths. Exercise policy disabled on both chains, each pin mismatch, reused or nested-only IDs, bad cwd, conflicting success, text-only diagnostics, overage, 401/403, mixed 529 then 429 and malformed or cancelled capture. Test unsafe files, ambient precedence, redaction and legacy replay on native platforms.

## Migration and distribution

Enable only by explicit private host configuration. Disable future escalation by removing the extension under a fresh host pin while retaining historical evidence and balances. Update worker-handoff guidance, category contracts, README, installation, runtime, workflow, reviewer, configuration and operator guides together. Publish no credentials or real host examples.

Plan reviewer 0.42.0 → 0.43.0 (frontmatter version only in SKILL.md, ≤5,500 characters, 46 files), delivery 1.32.0 → 1.33.0 (≤60 files, SKILL.md <20,400 bytes) and autonomous-orchestration plus openspec-development 1.32.0 → 1.33.0. Synchronize all six manifests, release notes, packaging, harness and well-known inventories. Reuse scoped modules, check script warning limits and keep each synchronized spec below 38,250 bytes. Require isolated build and native Linux, macOS and Windows evidence before claiming integration.
