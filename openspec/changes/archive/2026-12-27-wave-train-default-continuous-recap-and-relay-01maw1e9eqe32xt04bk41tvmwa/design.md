---
metadata_version: 1
artifact: design
change: wave-train-default-continuous-recap-and-relay-01maw1e9eqe32xt04bk41tvmwa
---

# Bounded Wave-Train closeout

## Context

Because `skip_specs: true` leaves zero native spec deltas, execution is **Task-Guided** through `tasks.md` under a separate bounded Supervisor execution grant. The Goal-First delta checks in `delivery-control.mjs` (`goalContractIdentity` and `goalContentPaths`) do not apply.

The short request parser returns a project, three waves, six wall hours, `wave-train.pause` and operational auto-promotion by default. The bootstrap preflight reports `authority: "none"`. Neither has live evidence of a grant or hub destination. Step 6 currently mentions successor dispatch before feedback. The clean-halt hint also suggests a recap preview even when closeout should already have retained it.

## Goals / Non-Goals

Make every train exit accountable and keep eligible work moving without another operator invocation. Preserve manual supervision, read-only `next` and `revisit`, grant formats, private bindings and existing adapter qualification. No background daemon, new grant source or wiki schema change.

## Decisions

### Show verified capabilities

Keep `wave-train.mjs` request validation side-effect free. Preserve existing defaults, explicit bounds, invalid-input rejection and preflight output. Use the same status vocabulary in Supervisor startup and clean-halt reports after live checks. A parser result alone cannot assert readiness. Cover the CLI boundary in the Supervisor suite and correct any inconsistent validation or output within the package.

| Field | Report |
| --- | --- |
| `continuous` | `on` for authorized automatic continuation, otherwise `off` with the stop reason. Report queue exhaustion distinctly from lost authority. |
| `auto_recap` | `on` for every train wave. At halt identify the retained result or the precise evidence gap. |
| `upstream_feedback_relay` | `on` for verified end-to-end authority, otherwise `held` with the missing binding field, intake grant, notification grant or live target proof. Show intake and notification dispositions separately. |

Report field names without disclosing private values. Recompute at closeout and before each action. A startup summary cannot authorize a later write.

### Keep reporting within package limits

`skills/delivery-operations/release-train-supervisor/scripts/wave-train.mjs` currently uses 897 / 900 lines (`scriptMaxLines`). Keep live status reporting in Supervisor guidance and existing CLI formatting within that limit. If new helper logic is necessary, put it in a separate package module and synchronize file inventories in `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs` and `tests/release-notes.test.mjs`.

Keep the Step 6 checklist concise and link to the detailed references. Supervisor `SKILL.md` currently uses 15,825 bytes and 203 lines. Stay below the 20,400-byte warning threshold (`skillMdWarnBytes`) and respect the hard limits of 24,000 bytes and 500 lines in `scripts/limits.json`.

### Gate every exit in Step 6 and references/wave-train.md

1. Reconcile claims, settlement and shipment evidence. For every closed wave, including the last, paused or zero-shipment wave, answer all seven questions. Run the Friction Miner and preview `wave-recap` without write flags against the closed record and linked friction log. Record full `shipped_change_ids` or an empty array.
2. Follow `references/self-improvement-loop.md` for drift coverage against shipped `scope_specs` excluding `none`, integrated product head and applicable store head. Retain the recap, drift status and evidence in approved private records. Separate wiki write permission is required for wiki persistence. Record incomplete coverage explicitly and halt on missing required evidence, budget or authority. Never claim a successful recap from a scaffold.
3. Record feedback disposition even when nothing qualifies. Honor pause and governance stops before any further side effect. Keep local governance observations subject to Decision Cards.
4. Refresh the queue with `wave-plan --emit-handover`. Stop with a reason if empty, blocked or unsafe. Check revocation, pause entry, expiry, elapsed wall time, all claims including failed launches, spend, scope, custody, pending decisions, independent review, CI and security. Recheck before exclusive claim and dispatch with separate phase grants. Never reset limits on rotation.
5. For eligible work automatically follow the existing fresh-context successor procedure. Verify the compact handover and live successor startup before retiring the caller. Reconcile uncertain launches before any retry. At halt report the checklist results and remaining bounds. Offer hints only after required closeout.

### Relay under separate grants

Classify each finding. Keep project-specific and uncertain observations local. For reproducible framework defects verify the ignored, untracked `_meta/local.md` binding, approved hub root, trusted scripts, project key, specific Herdr match and fixed Later lane. Require external intake permission before accessing the hub. Local grants confer no hub rights.

Strip local paths, usernames, secrets and private identifiers before forming titles, keys or synthetic examples. Under writer custody check the current batch and recursively inspect Now, Next, Later and Shipped for matching base slug, normalized friction ID or hash. Defer on incomplete inventory. Use the bound `wiki.mjs brief-new --lane later` for novel findings and run the target `wiki-check.mjs --strict` against that root.

Only after a successful nonempty batch and separate notification permission, resolve the unique live hub Supervisor using the Herdr handoff procedure. Send one concise pointer with vault-relative paths. Never guess a terminal, commit or push the hub, promote or launch upstream work.

## Risks / Trade-offs

A write may succeed before a check or notification fails. Retain uncommitted relative paths, strict-check outcome and unnotified status locally for upstream custody. Reconcile uncertain writes before repeating intake. A relay hold alone permits local continuation when all local gates pass. Respect dirty-checkout stops.

## Verification

Add CLI fixtures in `tests/delivery-operations-wave-train.mjs` under the existing `testWaveTrain` registration. Run them through `tests/delivery-operations-supervisor.test.mjs`, preserving existing cases. Keep this fixture work under #1103 and leave the #1104 specs and #1105 shard files untouched.

Use synthetic fixtures for two consecutive waves, final and empty queues, explicit one-wave bounds, pause between claim and dispatch, expiry, failed gates and incomplete drift proof. Exercise mixed findings, moved duplicates, missing bindings, intake-only grants, strict-check failure, stale or ambiguous panes and a single successful pointer. Check Step 6 ordering, both status reports, CLI compatibility, cross-links, headroom and version pins across the approved guides and tests. No live vault writes or messages during verification.
