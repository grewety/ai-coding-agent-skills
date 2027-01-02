---
metadata_version: 1
artifact: design
change: herdr-core-wave-launch-and-batch-grant-cli-01mbaezft8c6s6np0qebqm5cnk
---
# Design

## Context

The current Core launcher resolves placement and checks an attempt label for one Driver in the caller's directory. Windows regular sessions also check process and directory identity. The prompt helper already stores private briefs and the handover CLI describes and reads decisions. Its handover writer belongs to the Driver. The Supervisor needs a distinct publication path.

## Goals / Non-Goals

Keep one interactive Core entry point and the existing per-change trust boundaries. Preserve single-agent syntax, runner attempts, Windows regular and test lifecycles and manual decision reads. No new scheduler, claim source, dependency or automatic retirement.

## Decisions

### Select one operation

Accept either `--wave-launch <request.json>` or `--batch-grant <request.json>` plus optional `--dry-run` and `--json`. Keep legacy parsing separate. Read a bounded owner-private versioned request outside Git with project, wave, approved repository and records references and a nonempty ordered slots array. Each slot names a change and independent evidence references. Launch slots specify base, branch, destination, brief, phase and agent. Grant slots identify a decision, checkpoint and separate session binding. Refuse unknown or duplicate keys, mixed modes, arbitrary argv, aliases and duplicate targets.

Preview validates static inputs and renders sizes in memory. Report pending live checks explicitly. Use allowlisted slot indexes, outcome codes and monitor obligations even on exceptions. Never echo input, raw stderr or transcripts. Execution repeats admission from current trusted sources. A preview cannot be promoted to proof.

### Check the whole selection before dispatch

Request fields only locate candidate paths. Resolve trusted roots from the verified vault's `_meta/local.md` and check project identity, selection, scope and brief hashes against the project's `PROJECT.md` and `briefs/now/`. Request strings confer no authority.

#### Distinguish project bounds from phase authority

Verify operator wave confirmation and determine each slot's phase from trusted operator records and current project state. Per-change phase authority comes from `$RECORDS_ROOT/<change_id>/grant.json`, `$RECORDS_ROOT/changes/<change_id>/planning/continuation.json` or a sealed operator phase confirmation. Match its `change_id`, `phase`, `base` commit and `brief_sha256` to the selected change, Git, the current brief and the corresponding `$RECORDS_ROOT/changes/<change_id>/phase*-instructions.md` or brief seal. Instructions alone grant no authority.

Determine Wave-Train participation from the verified project and claim. Require `$RECORDS_ROOT/grant.json` only when either runs under Wave-Train bounds. Outside Wave-Train, an operator-confirmed wave or action normally has no root grant. Verified per-change phase authority suffices in that case. A missing file alone cannot establish that Wave-Train is inactive.

Under Wave-Train, verify project bounds and the separate per-change grant independently. Check the root record's project identity, `grant_id`, `deadline`, `auto_promote` and `auto_approve` against the claim and requested action. Hold if the root record claims per-change phase or decision authority, names a different project, has expired or its flags conflict with the authorized action. Project bounds never supply a decision payload.

The operator-sealed `$RECORDS_ROOT/grant.json` is immutable. Its `waves_remaining` sets the authorized ceiling. Admission and every subsequent slot check verify the same independently recorded SHA-256 digest.

Adopting `--wave-launch` under Wave-Train requires a fresh `grant_id` dedicated to that route. Multiple waves may share it within the ceiling. Manual and legacy launches, including rollback, require a different grant.

The `--wave-launch` coordinator alone records consumption. After whole-wave admission, serialize starts under the project claim. Before calculating capacity, verify that `$RECORDS_ROOT` exists and is owner-private. Under that lock, reconcile these private sources across the whole project, including changes outside the proposed wave.

- Enumerate every directory under `$RECORDS_ROOT/waves/`. Check each `<wave_id>/wave-launch.json` against its directory and check launch history and ledgers for evidence of a start wherever that file is missing. Accept an absent `waves/` only when the verified root listing proves its absence. An empty listing confirms zero wave directories.
- Scan `$RECORDS_ROOT/changes/` for all per-change launch records, private launch histories and `driver-handover.json` files. Include the project's direct `$RECORDS_ROOT/<change_id>/driver-handover.json` records and any Supervisor wave index or ledger under the root.

Every Wave-Train `--wave-launch` start and launch record carries an explicit `grant_id`. Match starts by grant and wave ID. Before considering timestamps, match each `driver-handover.json` to the Supervisor's `$RECORDS_ROOT/<change_id>/launch.json` or private launch history by `change_id` and either `attempt` or `session`. Use the verified private session binding to establish that link when the handover omits those identifiers. Hold on ambiguous or conflicting matches.

A matched handover inherits the launch record's `grant_id`, `wave_id` and original launch timestamp. Count the corresponding wave start once across all its handovers. A later handover update cannot turn a pre-grant launch into activity under the new grant or make a prior wave appear to use another route.

Only for a launch or handover with no matching launch record, flag every active or overlapping grant whose `issued_at` is at or before the entry's `created_at` or `updated_at` as a possible mixed route. Hold before mutation on a missing match or unverifiable or contradictory timestamps. Time-based attribution cannot establish a valid launch binding.

Exclude a wave whose verified original launch predates `grant.issued_at` and is bound to another grant or a legacy or manual route. It needs no `wave-launch.json`, consumes no capacity under this grant and causes no hold. A missing start record triggers a hold only if the wave is attributed to this grant, started at or after `grant.issued_at` or has an unverifiable launch time.

The required regression fixture gives one dedicated grant capacity for two waves. Retain the first wave's start, launch records and Driver handovers. Also retain a matched Driver from an excluded legacy wave started before `grant.issued_at` without a `wave-launch.json` start record. Update that Driver's handover after grant issuance. Run `--wave-launch` for the second wave under the same grant with eligible fresh slots. Assert admission succeeds without a mixed-route or missing-start hold, the first wave consumes exactly one unit and the second start consumes the remaining unit.

Verify empty history for a fresh grant only after both scans and ledger reconciliation show zero records referencing that `grant_id`, zero missing required start records and zero unattributed legacy or manual launches or handovers since `grant.issued_at`. Immediately hold on any unreadable, symlinked, unsafe, incomplete or conflicting source or inconclusive scan.

For a new `wave_id`, subtract the number of distinct verified starts for this grant from `grant.waves_remaining`. Refuse before mutation at zero or below. With positive capacity, under the same lock and before slot one's first effect, atomically publish one exclusive start record binding the project, `grant_id` and `wave_id` at `$RECORDS_ROOT/waves/<wave_id>/wave-launch.json`. Publication consumes one wave for all slots. Verify readback before proceeding.

The unchanged `wave-train-tick` and `wiki-delivery-sync` planning routes only read these bounds. Neither decrements `grant.json` nor writes `wave-launch.json`. Hold if that separation cannot be verified or consumption records are unexpected, contradictory or unverifiable.

Refuse a request repeating an existing `wave_id` before mutation unless recovery of that interrupted wave is separately authorized. Recovery reuses the same `wave_id` and recorded start. At every subsequent check, including recovery and pre-input checks for slots 2 through N, verify the recorded start for that grant and wave and confirm the grant remains unrevoked and unexpired. Hold if the start cannot be verified. Never require a positive balance again or consume another wave, even if the recorded start exhausted the balance.

A `--batch-grant` relay to live Drivers in that wave neither checks nor consumes `waves_remaining`. All other applicable bounds remain in force.

Independently hold on missing, expired or revoked phase authority or disagreement among per-change records about change, phase, base, brief digest or validity.

A sealed record is a regular file with `nlink === 1` on a symlink-free path in an owner-private directory outside Git. Require owner-controlled POSIX modes `0700` for the directory and `0600` for the file, or Windows `privatePath` owner-only ACL checks for both. Verify the file's SHA-256 digest against a reference recorded independently outside the request or through verified `delivery-cli.mjs` readback. Hold if custody or digest verification fails.

#### Fresh slots only for `--wave-launch`

An authorized recovery request lists only reconciled, unattempted or retired slots. Omit completed slots with live Drivers from the request. Before any wave mutation, reconcile every requested change against live Core inventory, private launch history, handover records and Git worktree registrations. Reject the entire request if any listed slot has a live Driver, an unretired launch record, an occupied worktree conflict or unverifiable history. Missing records alone cannot establish a first launch.

For a verified first launch, require absence of `$RECORDS_ROOT/<change_id>/driver-handover.json` and prior Driver bindings. Initial planning requires neither a frozen plan nor a candidate.

Before a follow-on wave, the Supervisor retires the prior Driver through its existing retirement procedure. After verifying exit, the Supervisor records `retired: true` and a valid `retired_at` timestamp bound to the original `change_id`, prior `phase` and `attempt`. It seals this evidence in its private launch record, its private launch history or `$RECORDS_ROOT/<change_id>/driver-retirement.json`. This step belongs to the Supervisor and requires no standalone Core retirement tool.

For that attempt, `--wave-launch` checks all three locations and reconciles any retained handover. Any one matching sealed record satisfies the retirement evidence requirement. Hold on contradictory records across locations or any unresolved unretired record. Independently confirm the prior terminal is absent from live `hc ls --json` inventory and no live session binding remains.

Determine one expected commit from the fresh phase authority before mutation. Use the verified `base` for initial planning, or the exact frozen plan or verified checkpoint commit bound to the new phase. Reuse the retained clean, unoccupied linked worktree on the change branch. Refuse the wave before mutation on dirty state, wrong branch, occupied session or `HEAD` differing from that commit. Never reset or bypass a conflicting checkout. Only when no worktree exists may the Supervisor create one at an unused path on the approved branch at that commit. Establish a fresh attempt and binding before input.

#### Live Driver decisions through `--batch-grant`

Only `--batch-grant` and existing qualified decision routes may continue or unblock a live Driver. Never launch another Driver to deliver a decision.

Read operator confirmation and the separate phase grant through the project's verified `delivery-cli.mjs` route. Check the `decision` result, including any `shortDecision` approval and separate local grant, or the `brief-continue` result for sealed brief continuation. Depending on the configured layout, these records can include `continuation.json` and `local-decision.json` under `$RECORDS_ROOT/changes/<change_id>/planning/`, or `operator-decision.json` and `grant.json` under `$RECORDS_ROOT/<change_id>/`.

Match the verified approval and grant to the exact change, action, checkpoint, applicable plan or candidate, validity window and remaining limits. Require an existing `$RECORDS_ROOT/<change_id>/driver-handover.json` and cross-check it against current `delivery-cli.mjs` readback and Git identity. Require the Supervisor's private launch record and match its session binding to the live Core terminal and existing worktree. Refuse missing, conflicting or substituted evidence even when request fields agree with each other.

#### Shared checks and startup

Reconcile all open PR pages, active Now inventory, current brief hashes and admission guards, applicable leases, claims, pauses and readiness. Run trusted overlap-check for every proposed pair and against all active slots, allowing only declared mechanical parallel_companions with independent disjoint primary scope. Verify canonical repository identity and exact integrated base. For a new worktree require an unused path and an unoccupied branch. An existing branch must already point to the authorized commit. Validate Core version, identity and placement before writes. Recheck mutable evidence at each effect.

For new launches use fixed Git argv and check branch, common Git directory, HEAD and cleanliness after creation. Store each qualified brief with driver-prompt.mjs. Launch the interactive Driver idle via `hc run --bg --no-parent --no-notify` with explicit cwd, fresh UUID and no initial prompt. Reuse Windows binding criteria without importing the executable lifecycle.

The verified Core 0.1.23 idle `hc run --bg` receipt returns `address`, `agent`, `cwd`, `name`, `state` and `turn` and omits `first_message`. Only a run carrying a message treats `first_message.sent === false` as a delivery failure. Independently verify Core identity and live `id`, `address`, `created_ms`, `pid`, `attempt`, `agent`, `herdr.space` and `cwd`. Always hold on malformed receipt or live fields, shell foreground, caller reuse or mismatched identity, space or attempt.

After startup verification, recheck the full live binding, authority, grant freshness and applicable leases and claims immediately before each input. Relay the literal single-line brief pointer of at most 500 characters once via separate `hc send`. Use `hc keys <address> enter` only if native readback proves that exact draft awaits submission and the same checks still pass. Verify delivery through the native session and hold uncertainty without resending.

### Serialize irreversible effects per slot

Keep a private exclusive attempt record before dispatch. Bind the change, request and phase to Core and terminal identity, process birth, placement, agent and canonical worktree identity. Verify private owner and permissions including Windows ACLs and reject links, traversal and substituted directories. Preserve existing intake and transport guards. Deliver literal text as a single qualified input argument without shell evaluation, checking final rendered length including quoting.

In handover-write.mjs reuse descriptor validation and freshness comparisons. Bind expected values to independent checkpoint observations and verify action-specific grants including any local execution component. Reject shared payloads and reused decision IDs across invocations. Serialize writers per change, verify prior state under lock and stage a private exclusive sibling file. Flush, atomically rename and compare readback before revalidating authority, freshness and the full live binding immediately before send. Keep terminal data out of the decision schema.

## Risks / Trade-offs

- A batch cannot atomically roll back terminal input. Persist intended and observed effects separately. On a timeout, crash gap or conflicting writer, hold the uncertain slot and untouched remainder. Reconcile private records, Core inventory by attempt, native session and Driver checkpoint before separately authorized recovery.
- Monitoring can be missed after partial success. Every affected result must require the Supervisor to arm and verify one bounded check per original request in the same turn, including uncertain delivery. CLI output alone proves no monitor.
- Keep the Supervisor package at 50/50 files with zero net-new files. Keep orchestration in `herdr-core-launch.mjs` and extract only domain checks into `driver-prompt.mjs`, `herdr-windows-run.mjs` and `handover-write.mjs`. Replace superseded documentation in place. Check projected sizes after spec sync and retain original suite coverage with isolated mock hosts.

## Migration Plan

Document synthetic requests, refusal codes and manual reconciliation in the existing references and guides. Keep existing routes available for rollback after outstanding attempts settle. Track live host qualification separately from mocked platform checks.
