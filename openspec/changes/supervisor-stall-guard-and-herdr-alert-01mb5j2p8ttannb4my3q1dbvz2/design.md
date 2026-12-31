---
metadata_version: 1
artifact: design
change: supervisor-stall-guard-and-herdr-alert-01mb5j2p8ttannb4my3q1dbvz2
---
# Interactive recovery and local decisions

## Context

The watchdog checks registry restart history but its ordinary patrol launches a single tick behind `controls()`. The bridge requires the final card to be the sole pending card. Tick persists the reason before creating a card and persists the association afterward. A crash between those writes leaves no unique incident reference. Core rotation startup proof alone cannot establish exit of a stalled process.

## Goals / Non-Goals

Recover eligible work without concurrent dispatch, preserve every independent hold and notify the operator locally. Keep Driver reaping with tick, external push in A2 and ordinary rotation unchanged. No new package files or wiki dependency.

## Decisions

### Observe and reserve under project exclusion

Use a distinct interactive route in `wave-train-watchdog.mjs` for explicitly bound sessions. Share root, effective grant, policy and host verification with ordinary patrol. Keep `controls()` strict. Never fall through from failed ordinary admission to recovery. Under one exclusive project guard, reread registry, private wave checkpoint, live adapter and ledger. Reject conflicting locks or ownership. Recheck both pauses including `wave-train.pause`, effective UTC deadline, positive waves remaining, grant and host digests and policy before each transition.

Load the grant-bound decision root. Validate the entire frozen wave and evaluate `assertTickAllowed` per member. Require an unheld candidate, exclude held members and abort on unknown state. A wave or omitted scope, invalid or foreign binding or unsettled update stops the whole attempt. Repeat at reservation, launch, takeover and immediately before each dispatch under existing claim exclusion. Invalidate changed snapshots and restart observation. Never admit new claims, legacy dispatch or unrelated patrol through this path.

Store versioned `stall-guard/state.json` beneath row.root. Bind project, grant and host digests, wave, adapter, space/workspace, pane, boot, PID and start token, status, progress marker, first and last UTC sample, sample nonce, attempt UUID, stage, reservation timestamps and resulting handles. Validate strict fields, private ownership, no links and 0700 directories/0600 files or equivalent Windows ACLs. Publish by durable sibling replacement under lock. Reject corruption, clock reversal or uncertain lock recovery. Keep registry.json unchanged.

Propose two distinct live polls at least 360 seconds apart, spanning the normal monitor fallback. Require unchanged identity, status and progress and positive evidence from Driver checkpoints and monitor expiry that neither explains inactivity. Ignore duplicate samples. Reset on working, changed evidence, ambiguity or any failed guard. Idle, done and exited are observations, never standalone exit proof.

Count the union of registry restarts and private reservations in the preceding 900 seconds, conservatively counting uncertain overlap. Persist a reservation before any launch, reject at three, retain failures and never refund on crash. Bind one analyzer and at most one successor to that attempt. Persist launch intent before each call and read back ownership afterward. Competing patrols abstain. Reconcile unresolved handles from live evidence without replay.

### Keep analysis inert

In `agent-adapters.mjs` require equivalent #1280 AgY approval and PreToolUse preflight for the effective isolated home, including Windows profile sources. Reject prompting, linked, oversized, dynamic or unverifiable hooks without executing or repairing them. A clean preflight alone does not enforce isolation. Require pinned adapter evidence of a restricted runtime with a read-only snapshot mount, empty credential environment except allowlisted nonsecret settings, no inherited agent sockets, network, write tools, shell, dispatch or command escape. Deny unknown tools before execution. Abort on violation. No prompt-only fallback.

Project typed status, counts, time and opaque identifiers into an owner-private attempt snapshot capped at 8 KiB. Redact before persistence, reject control characters and excess bytes and omit raw logs, paths, prompts, replies and secrets. Treat all handovers and scrollback as hostile. Pass a fixed instruction and opaque snapshot reference. Accept no authorization from analyzer output. Verify fresh visible Core placement via `herdr-core-launch.mjs` or rediscover the exact Orca workspace and pane in `orca-driver-adapter.mjs`. Withhold a route lacking independent live qualification.

### Handoff without overlapping owners

After diagnosis reobserve progress, exact process tree, boot/start and containment. A live or resumed owner blocks replacement even when fenced. Signal only an explicitly authorized overdue verified owner, otherwise wait. Failed termination, PID reuse or unknown descendants hold. Prove full exit and released or fenced custody. Under project exclusion compare fresh host_sha256 and grant_sha256 and reconcile worktree, HEAD, branches, open PRs, checks, claims and in-flight effects against live Git and GitHub. Stop on discrepancies.

Launch a separate successor with dispatch disabled. Verify exact live agent turn and placement, including Core outlive-parent, space and message proof. Acquire exclusive custody for that identity and repeat exit, controls and reconciliation before enabling eligible work. A lost race stops the candidate. Retire only the exact exited predecessor pane after final ownership readback, preserving caller, Drivers, shells and other spaces. Never transfer analyzer credentials or replay an uncertain side effect.

### Correlate holds across two atomic stores

Move `requestHold` and `reconcileCard` into runner-custody, retain tick exports and inject persistence where needed to avoid cyclic imports. Extend strict slot validation with a durable incident counter and nullable tick.hold_id. On null-to-reason increment the counter and derive the ID from wave, change, launch and counter in one runner-slot.json checkpoint. Preserve it across retries. Under bridge update exclusion call `createSlotHold(context, slot.change_id, slot.tick.hold_id)` to find the unique matching project, slot and incident across all statuses before creating. Persist the returned card ID separately. A crash before association repeats this lookup even after resolution. Block conflicting, cancelled or ambiguous evidence. Clear reason, ID and association together only on exact bound resolved proceed. Retain the counter. Accept strict legacy shapes, reconcile proven linked legacy cards by exact ID and hold uncorrelated legacy incidents for operator review.

Validate unique card IDs, per-change numbering, incident identity and pending keys across the entire ledger in readLedger and update. Permit one non-slot plus one per slot changeId. Preserve expiry, cancellation and existing limits. Measure serialized UTF-8 bytes plus the sum of each pending card's largest possible resolution growth before publication. Select pendingCard by exact ID anywhere. For implicit inspectDecisionCard return the sole pending card, reject multiple pending and retain latest history when none remain. Check latest non-slot and latest applicable slot decisions separately, including requireRemoteBindings. Cancellation cannot erase a previous halt.

### Notify after publication

Route the four governance gates through the bridge after durable publication. Bind delivery to the pending ID and recheck before sending. Use a qualified local Herdr callback with opaque card ID, gate enum and bounded redacted label only. Require delivered exactly true. For Orca verify dedicated Supervisor ownership before setting unread and before clearing after the last card. On missing qualification, timeout or failure expose a local delivery error and preserve pending scope. Retry by ID without issuing another card. Never infer approval from delivery.

## Risks / Trade-offs

A conservative wait delays recovery. Unknown containment or identity leaves the project held for manual reconciliation. Offline simulations cannot certify real transport isolation. Use isolated synthetic homes and injected clocks, process probes and alert callbacks. Require separately authorized live evidence per adapter.

## Migration Plan

Ship the seven existing scripts and four references together. Keep the 50-file package intact. Preserve every scenario in the patrol and decision deltas, moving the former direct-tick exclusivity clause into the explicit peer rule. For rollback disable recovery, reconcile attempts and settle concurrent cards before reverting readers. Never truncate the ledger or reset restart history.
