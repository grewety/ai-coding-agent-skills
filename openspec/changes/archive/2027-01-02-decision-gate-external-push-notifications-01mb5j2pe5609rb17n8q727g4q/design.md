---
metadata_version: 1
artifact: design
change: decision-gate-external-push-notifications-01mb5j2pe5609rb17n8q727g4q
---
# Design

## Context

At e703cb74 the bridge posts publicCard, discards the response body and relies on an injected Hermes adapter. Its private writer reserves resolution space only for pending cards. Patrol spawns tick with internalEnvironment and returns early for interactive rows. Reaping can create holds before the execution host loads. A sender attached only to successful ticks would miss the pauses that most need operator attention.

## Goals / Non-Goals

Notify on scope or goal drift (scope-drift), cap-exhaustion, security-disposition and governance-stop, including slot holds. Keep finish separate. Preserve Herdr and Orca desktop alerts, terminal rendering, existing fallback and Direct-CLI review. No local Hermes process, executable discovery, CPython or distlib qualification, automatic reply, new approval path or live gateway pilot.

## Decisions

### Resolve private custody before enrollment

Use optional externalPush with exactly transport and channel. Webhook accepts kind webhook. Hermes accepts telegram, discord, slack or cli. Require channelBinding and responderBinding as lowercase 64-hex digests. Reject unknown keys, incompatible kinds, literal destinations and tokens. Extend standardHost in wave-train-runner.mjs and qualified pinnedAdapter without relaxing project, grant, pipeline, policy or override checks. In reapHost return externalPush alongside the Herdr Core (`hc`) adapter and use host.verifyContainment?.bind(host) and host.treeEmpty?.bind(host). Missing methods remain insufficient where custom containment proof is required.

Place read-only readHostExternalPush and parseExternalPushConfig in agent-adapters.mjs. Keep that leaf independent of put, grantDigest, wave-train-runner.mjs, wave-train-lifecycle.mjs and the bridge. Callers verify custody and supply trusted inputs. Keep record-io.mjs byte-identical to wiki-delivery-sync. Replace top-level await in both decision-gate-bridge.mjs and wave-train.mjs with guarded async entry functions invoked without awaiting module evaluation. Preserve output and exit handling. This lets a pinned module import the runner through custody and wave-train while either CLI is active.

For decisionGateCli and wave-train.mjs decision-gate, resolve --claim-dir only from the explicit private directory or, if absent, --records-root. Reject empty, duplicate or unsafe input. Read private grant.json with validatedGrant and reject unknown controls. Tick loadGrant requires a colocated ledger, so retain that restriction for ticks and use decisionDirectory(claimDir, grant, env, undefined, recordsRoot) for standalone calls.

- When `grant.decisionRecordsRoot === undefined`, select `claimDir`. If `env.RECORDS_ROOT` is set and fails to match `claimDir`, reject with `decision-records-root-ambiguous`.
- When the grant pins the root, use `selectedRoot = grant.decisionRecordsRoot` and ignore `env.RECORDS_ROOT`.
- In either case, reject an explicit `--records-root` (`recordsRoot`) that conflicts with the selected root with `Wave-Train decision records root mismatch`. Verify that the selected root is private.

Verify --host-sha256 against grant.host_sha256 and the bytes of exactly one private host.json or runner-host.mjs inside claimDir before evaluation. Reject links, drift and ambiguous selection. Require --project === host.project === grant.project or invalid-project-binding.

Plain create remains create-only. Both Supervisor and recovery CLIs handle `create --dispatch` in the following order.

1. Verify directory, grant, decision root, host file pins and request project before probing. Reject a missing or invalid effective claim directory, a grant.decisionRecordsRoot mismatch, a --host-sha256 mismatch or a project mismatch outright. Persist no card. A host-reported project mismatch is a custody failure even when push is unavailable.
2. With verified custody and otherwise valid card input, a failed custom probe or timeout at 2000 ms returns `probe-failed`, absent externalPush returns `external-push-unconfigured` and an ineligible gateType returns `ineligible-gate-type`. In each case persist the plain unenrolled card, preserve local attention and the recovery pause, and return successful creation with the fixed non-fatal push error. Omit pushEnrolled and pushState. Do not claim or send.
3. For an eligible card with verified opt-in, derive transport and channel from the host, reject conflicting input and write pushEnrolled true with the new card in one update. Dispatch that exact ID after publication, leaving a pending card recoverable if interrupted.

Never trust caller-supplied push metadata or retrofit a reused hold. Apply the same live verification to explicit external dispatch and library calls. Keep requireRemoteBindings, exact active ID, code, expiry, replay and both binding checks on verify-reply and cancel, including gateway forwards and existing bound Orca. A receipt cannot settle a card.

Both standalone CLIs (`decision-gate-bridge.mjs` and `wave-train.mjs decision-gate`) and library dispatch resolve `externalPush` from a verified `runner-host.mjs` using the same out-of-process Node probe as tick and patrol. Strip the child environment, bound output and terminate the child within 2000 ms. Never import custom host JavaScript in the calling process for push discovery. Probe failure prevents new claims.

### Separate local display from wire data

Keep publicCard for create, inspect, verify-reply, cancel and local display, additionally omitting pushEnrolled and pushState. All three send paths call outboundPushPayload(card) on validated data and serialize exactly this projection.

```js
({
  schemaVersion: 1,
  cardId: card.cardId,
  projectDigest: sha256(card.project).slice(0, 12),
  changeDigest: sha256(card.changeId).slice(0, 12),
  gateType: card.gateType,
  status: card.status,
  createdAt: card.createdAt,
  expiresAt: card.expiresAt ?? null,
  channelKind: card.channel.kind,
  options: card.options.map(({ code, recommended, outcome = null }) =>
    ({ code, recommended, outcome }))
})
```

Exclude raw project, changeId, summary, dangerTag, label, stateFile, bindings, paths, usernames, credentials and untrusted terminal or PR content. Use fixed errors without echoing URLs, response material or exceptions.

### Claim once across every caller

1. Strictly validate optional boolean pushEnrolled and optional pushState with status, claimedAt, optional completedAt and error. Validate timestamps, state-specific fields and bounded error codes. Preserve legacy reads. At entry to **both** reconcileExternalPush and dispatchDecisionCard run a dedicated locked sweep before any eligibility, route or environment shortcut. Across all pending, expired, resolved and cancelled cards, convert claims older than CLAIM_ABANDON_MS (60000 ms) to failed with abandoned-claim-unknown and completion time. Never resend.
2. Before claiming require pushEnrolled === true (otherwise legacy-channel-unbound), an exact current verified transport, channel.kind, channelBinding and responderBinding (otherwise stale-host-route), eligible pending gate, valid time and a configured pinned destination. Recheck live custody immediately before claim and compare the latest ledger card under lock. Missing environment returns skipped-unconfigured-env without consuming the attempt. Existing attempts return already-claimed or already-dispatched.
3. In update, atomically transition absent pushState to claimed with claimedAt. On **every** ledger write add 256 bytes per active claim before filtering by pending status, in addition to existing resolution reserves. Reject insufficient capacity before sending. Keep the 1 MiB ledger and wave admission margin. Concurrent resolution or cancellation retains the reserve.
4. Release all ledger and tick locks before I/O. Merge sent or failed with completedAt and any fixed error into the latest matching claim under lock, preserving concurrent decisions. Release its reserve only on terminal transition. Retry completion lock contention only, at most five attempts with about 250 ms total backoff. Never repeat I/O or overwrite swept state. If completion cannot persist, leave the claim for the sweep.

### Recheck custody before each claim

Once the private ledger root and project are verified, direct ticks and patrol rows always enter `reconcileExternalPush` after lock release. Even if host discovery fails or times out, pass `externalPush = null` and run the status-independent abandoned-claim sweep first. Skip only new claims. Never open an unverified ledger.

At discovery, retain SHA-256 digests of the verified grant.json and selected host file bytes alongside the validated route. Keep the existing canonical grantDigest check separate from these file digests. Immediately before each claim, after lease release for direct ticks, reread both private files, revalidate the grant and sole host selection, and compare both file digests with their captured pins. Require the host digest to match the live grant.host_sha256 and approved host pin. Reject missing files, changed pins or custody drift without claiming or sending.

- For host.json, parse the freshly verified bytes and compare the live route with the enrolled card.
- For runner-host.mjs, reuse the validated externalPush captured by the bounded child probe only when both grant.json and runner-host.mjs digests are unchanged. Do not rerun the probe for that attempt. A failed probe leaves no route to reuse.

### Pin the sender and verify the receipt

Use dispatchDecisionCard and webhookURL as the single HTTP path. Select DECISION_GATE_WEBHOOK for webhook. For runtime Hermes, DECISION_GATE_HERMES_WEBHOOK wins even with DECISION_GATE_HERMES_TARGET present. Target alone returns hermes-cli-deferred-use-webhook before claim. Require SHA-256 of canonical URL href equal to channelBinding. Retain HTTPS or strict loopback HTTP, no userinfo or fragments. POST JSON with redirect set to error and AbortSignal.timeout(10000) covering body reads. Stream at most 16384 bytes, cancel on overflow and reject non-2xx, timeout, malformed nonempty JSON or negative receipts as transport-failed.

For every nonempty 2xx body from either webhook or Hermes gateway, require a plain JSON object satisfying `typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)` before checking receipt fields. Treat null, arrays and bare scalars as `transport-failed`.

- Generic webhook accepts an empty body or a validated object satisfying parsed.ok !== false && parsed.skipped !== true.
- Hermes gateway requires JSON satisfying `parsed.ok !== false && parsed.skipped !== true && (parsed.ok === true || Boolean(parsed.message_id))`.
- Injected Hermes requires SHA-256 of normalizedTarget to equal channelBinding before claim. The immutable destination syntax `^(?:telegram:-?\d+|discord:\d+|slack:[CGD][A-Z0-9]{8,24})$` always applies to injected Hermes sends, and `card.channel.kind === "cli"` waives only the prefix-to-kind equality check (`telegram:` / `discord:` / `slack:`). Reject topics, aliases and Slack W IDs even for cli. Pass only the opaque payload as card data. Race the injected `hermes` callback against the same 10000 ms deadline using a bounded timer race with `AbortSignal.timeout(10000)`. Require `success: true` before the deadline. On timeout, rejection or any other result, return `transport-failed` and record `failed` in the ledger without retry. Ignore late settlement.

### Preserve tick deadlines and reconcile after release

interactivePatrol creates no Decision Cards/holds. It reconciles local attention for existing cards and invokes guardSupervisor under the tick lease. A held return status describes recovery progress. Per-row push reconciliation runs after lease release.

Capture { root, project, externalPush } before observeSlots inside a best-effort try/catch. Parse pinned JSON synchronously. Probe custom bytes only in a separate Node child with stripped environment, bounded output and a hard 2000 ms timeout and termination. Validate returned data. No arbitrary host JS on the parent event loop before native slots. Failure sets externalPush to null for this tick without preventing observation or reaping.

Partition loaded checkpoints by !slot.tick || slot.tick.consumed || ["subreaper", "job"].includes(slot.tick.containment). Avoid extra containment.json reads. Use a single wave allowance, `observationBudget` (60_000 ms POSIX or 180_000 ms Windows). Record the monotonic wave start as the native pass begins.

- Each `observeSlots` call captures its own start time `started = mono()` and fixed pass allowance `activeBudget`. For native slots use `activeBudget = observationBudget`. Await that pass before starting custom slots. Measure `elapsedSinceWaveStart` from the original wave start and give the custom pass `activeBudget = Math.max(0, observationBudget - elapsedSinceWaveStart)`.
- Before each slot, capture `slotStarted = mono()` and compute the unused pass time `remaining = activeBudget - (slotStarted - started)`. Fail the pass if queued work has no time left. The per-slot limit `timeout` defaults to 15_000 ms on POSIX or 45_000 ms on Windows. Arm cancellation for `Math.min(timeout, remaining)`.
- Immediately after each observation resolves, mark the pass failed if `mono() - slotStarted > Math.min(timeout, remaining) || mono() - started > activeBudget`, even if cancellation has yet to fire. Preserve queue ordering within passes and combine failures without skipping remaining safe work. Block advancement on any failure.

Thread verified configuration through every reap hold, timeout handler, reconcileCard repair and subsequent inspection, policy and scope hold via requestHold → createSlotHold → createDecisionCard. Preserve incident identity and durable checkpoint on ledger failure. Keep direct reconciliation outside the lease by wrapping the tick body so early returns pass through finally and lease.release() before reconciliation. Keep the child environment stripped.

In watchdog patrol use one per-row finally after interactivePatrol or tick --once completion and lock release. Emit each result once after reconciliation, removing the early interactive result/continue. Independently reverify registry, private root, grant digest, project and host pin using watchdog environment even for held rows, pause, exhaustion or thrown controls. For each row, obtain externalPush from runner-host.mjs through the same verified out-of-process Node probe used by runTick. Strip the child environment, bound its output and terminate it at the hard 2000 ms deadline. Keep delivery credentials in the watchdog. On timeout or probe failure, report a sanitized pushAlertError, run the ledger sweep with no new claims and preserve the row’s hold and local attention. Continue to the next row without retrying the probe. Preserve status and localAlertError. Carry sanitized pushAlertError through patrol and summary(rows), excluding it from guardSupervisor observation hashing.

## Verification and delivery

Register new cases exclusively in these suites with private synthetic fixtures, controlled clocks, injected adapters and local HTTP doubles.

- **wave-train-watchdog.test.mjs** covers interactive and single-shot patrol, pre-held, paused, exhausted and throwing controls, same-pass actual outbound sends for reap and post-observation holds after child exit, stripped child environment, independent custody failure, summary and stable guard identity. Check exact decoded Object.keys() at both levels and leak sentinels across all three routes, including absent expiry and outcome. Exercise precedence with both Hermes variables (one pinned POST and sent), target alone (no state), missing env, invalid URL, hash, topic, alias, W ID and prefix, redirects, timeout, 16 KiB boundary, oversized, malformed, empty, skipped, ok false and positive receipts. Reject the conflicting Hermes receipt `{ ok: false, message_id: "x" }` as transport-failed and assert the ledger records failed. In a two-row patrol, seed the first held row’s verified ledger with a cancelled card whose claim is older than 60_000 ms and a fresh pending card. Stall its custom host probe. Assert bounded termination, pushAlertError in the summary, intact hold and local attention, abandoned-claim-unknown failure with the 256-byte reserve released, no new claim or send for that row and successful delivery for the following row.
- **wave-train-runner-tick.test.mjs** covers direct post-release sends, all hold paths, native hosts without custom hooks, failing and timed-out child probes, custom-first mixed checkpoints, shared elapsed budget and a synchronous final overrun preventing advancement. Assert native reaping completes first. For each host form, change grant.json alone or the selected host file alone between discovery and post-lease claim. Assert no claim or send in either case. With unchanged pins, verify one send after release, fresh JSON parsing for host.json and exactly one discovery probe with route reuse for runner-host.mjs.
- **wave-train-runner-tick-custody.test.mjs** covers both host forms, both direct CLIs and both import orders with a custom host importing wave-train-runner.mjs, separate claim and decision directories, omitted defaults, project, grant and pin mismatch, create-only compatibility, stale and legacy rejection, reply and cancel bindings. Race automatic and explicit dispatch, settle near capacity while claims remain active, exercise completion contention and sweep across every status even with missing env or changed route.
- Update “Decision transport adapters send display data only and cannot resolve cards” in place in delivery-operations-supervisor-runner-boundary.test.mjs with verified per-destination bindings, enrollment and fresh cards for independent attempts. Preserve all 171 titles and inventory hashes. Keep existing aggregate, packaging, version and documentation assertions in place. Run all six tick suites, affected suites and Goal Contract gates. Retain isolated Linux, macOS and Windows behavioral, security, duration and aggregate coverage evidence, subject to separate CI authority.

In `tests/wave-train-runner-tick-custody.test.mjs`, exercise both CLI entry points with `create --dispatch`. Test a throwing or timed-out probe (`probe-failed`), absent externalPush (`external-push-unconfigured`) and finish (`ineligible-gate-type`). For each assert successful creation, the matching non-fatal error, one durable unenrolled pending card, preserved local attention and pause, and zero sends. Separately reject missing or invalid effective claim directories, mismatched decision roots, host pins and projects with command failure, no new card and no send.

In `tests/wave-train-watchdog.test.mjs`, return 2xx with each of `null`, `[]`, `5`, `"ok"` and `true` for both HTTP transports. Assert `transport-failed` and a failed ledger attempt for each.

In the same watchdog suite, inject a never-settling `hermes` callback and advance a controlled clock to the 10000 ms deadline. Assert that dispatch returns `transport-failed`, the ledger records `failed` and releases the completion reserve, and subsequent reconciliation leaves the callback count at one.

Extend the stalled-probe case in `tests/wave-train-runner-tick.test.mjs` to create a new hold during reaping or a later check while discovery is unavailable. Assert that the card lacks pushEnrolled and pushState and that pushAlertError accompanies local attention. Restore discovery on the next tick and patrol. Verify the same card remains visible locally, still lacks both fields and returns legacy-channel-unbound for external delivery with no outbound call.

## Risks / Trade-offs

If the runner-host.mjs child probe fails or exceeds 2000 ms, the tick uses `externalPush = null`. A slot hold created during reaping or a later check in that tick has no `pushEnrolled` field. Healthy ticks and patrols never retrofit enrollment. External delivery for that card remains unavailable (`legacy-channel-unbound`). Operators rely on local terminal or Herdr attention and the initial `pushAlertError` to find and inspect the pending card. Document this fallback in the scoped wave-train, driver-safeguards and hermes-orchestrator references during implementation.

A crash after claim can lose a notification. Inspect the private card locally and verify replies normally. Never infer approval or retry uncertain delivery. To disable future sends remove opt-in under a newly verified host pin. Preserve ledger compatibility when rolling back because older strict readers may reject new fields.

Stage 2 is the independent review of the candidate after Phase 2 implementation. Under separate authority, coordinate Wave 69 before Stage 2 and finish. Rebase onto origin/main and take the union of verified `parallel_companions` entries recorded in the delivery wiki’s `projects/ai-coding-agent-skills/PROJECT.md`. Preserve #1335 patch history (1.39.1 and 1.72.1) en route to 1.40.0 and 1.73.0. Sync SKILL.md, Claude marketplace, changelog, README, scoped guides, references and existing tests. The five root and marketplace mirrors tested by harness-manifests.mjs select openspec-development 1.34.3 only. Leave those pins untouched.

Measure synchronized specs before delivery. Supervision starts at 44931 of 45000 bytes and requires #1329’s integrated 100000-byte limit before sync. Pipeline starts at 40499 and should stay below 45000. Hold on missing headroom. Keep scripts below the brief’s 50000-byte ceiling even after #1329 raises the general cap to 120000. Keep runner-tick at most 20 net lines above 871 and under 900, using existing modules for focused helpers. Keep the package at 50/50 files, README at most 16000 bytes and 300 lines from 15941 bytes, and instruction chains below 32768 bytes from 24451. Aim for zero net growth in README and instruction files without compressing safeguards.
