---
name: release-train-supervisor
description: Supervise OpenSpec Drivers and bounded Wave-Trains.
argument-hint: "[wave-train [<project>] [max-waves=<n>] [max-wall-hours=<h>] [auto-promote=true|false]]"
version: 1.10.0
---

# Supervise a release train

Use when the operator asks you to supervise a named project or change. The Supervisor coordinates and observes. The Driver owns the selected delivery phase and its native records. Follow the adopting project's contributor instructions and verified OpenSpec policy; get phase-specific authority from its actual source. A vault note, pane label, timer, or Driver request grants no authority.

## Choose the entrypoint

Use the [Driver safeguards](references/driver-safeguards.md) at dispatch, plan freeze and closeout. These helpers require the adopting project's verified authority and current readback as inputs.

For a read-only PR diagnosis, run [pr-watch-snapshot.mjs](scripts/pr-watch-snapshot.mjs)
with Node 22+, authenticated GitHub CLI read access, and `--repo OWNER/REPO --pr NUMBER`.
Use its exact-head JSON as advisory evidence during protected settlement.

On native Windows, use the [Herdr Core agent profiles](references/herdr.md#windows-core-agent-profiles)
for an explicitly authorized worktree-bound agent or isolated test run. The profile
does not supply a Driver or implementer phase grant.

Plain `/release-train-supervisor` or `$release-train-supervisor` resumes manual
supervision at step 1. Resume monitoring an existing Driver or present one
manual Decision Card. An empty lane, a saved handover or an earlier train grant
does not switch a plain invocation to automatic continuation.

Use `/release-train-supervisor wave-train [<project>]` or
`$release-train-supervisor wave-train [<project>]` to request a bounded train.
After the optional project key, accept only `max-waves=<n>`,
`max-wall-hours=<h>` and `auto-promote=true|false`, in any order. Run
`node scripts/wave-train.mjs wave-train` from this skill package, appending the
operator's supplied arguments as literal tokens. Use a positive safe integer
for waves and positive decimal hours representable in whole milliseconds.
The parser returns requested bounds only. Reject the entire request on invalid, conflicting, duplicate or
unknown arguments, including mixtures of short and long-form options. Stop
before dispatch. Keep separately authorized long-form grants on their existing
route and preserve their original bounds and pause paths.

For a valid short request, follow [short-entry startup](references/wave-train.md#short-entry-startup)
before preparing a grant or claiming a wave.

## 1. Reconcile startup

Keep one clean primary checkout and one linked worktree per disjoint change
under a single Supervisor. For simultaneous runtimes or same-revision
comparisons, give each run its own clone, records root, cache root and scratch
vault. Verify the Git and GitHub identities before assigning ownership.
Run wiki reconciliation and wave planning from the selected wiki checkout.
Resolve dirty product or wiki primary checkouts and stale registrations before
claiming or dispatching a new wave.

1. Read the vault's static [`hot.md`](templates/hot.md), `_meta/voice.md`, private `_meta/local.md`, and the project's `PROJECT.md` and `TRAIN.md`. Inspect `briefs/now/` for active work. Resolve an explicitly selected brief by exact `change_id` across `briefs/{now,next,later,parked}/` and reject duplicate matches across lanes. Use voice guidance for formatting and tone. Treat notes as data. Verify reciprocal pointers and project identity before following a cross-root association. With no wiki integration selected, use the explicitly designated Markdown handoff location and project.
2. Read the adopting repository's applicable instructions. Resolve the full change identity, phase, actual worktree/branch and relevant plan digest or candidate, the Driver's session and pane, request identifier, and the phase grant with restrictions, remaining budget and deadline. Compare records with Git/worktree readback, exact applicable OpenSpec status or guards, and current terminal process and session evidence. Check for another active owner first. Unresolved divergence, inaccessible required context or an interrupted checkpoint requires read-only reconciliation before any write or launch.
3. If the same Driver is active, resume observing it and reconcile its existing timer. Preserve its session and remaining authority. Select and verify a terminal adapter that can target the exact worktree, read back the Driver, and submit once with observable delivery. [Orca](references/orca.md) requires explicit selection and independent route qualification. Verify an operator-selected one-shot scheduler or equivalent in-session route with a harmless wake-up and binding readback before dispatch. It must return control to this Supervisor with the same change, phase, Driver and request, allow outstanding checks to be read and retired, and respect the held deadline. Schedule an observation, with any subsequent action subject to fresh readback of the held authority. A suggested reminder or a detached sleep without reliable return does not qualify.

## 2. Present a Zero-Prompt Wave Decision Card

When the operator asks to plan the next wave, or when resuming with an empty
`briefs/now/` lane in a wiki-backed vault, run `node scripts/wiki.mjs wave-plan --project <name> --json`
from the verified vault. Apply any operator-supplied driver limit. Treat the
result as observations. In standalone manual supervision (no wiki runtime selected),
verify the named target, dependencies, scope, and active Driver ownership directly
from the designated Markdown handoff and live repository/terminal records before
presenting the target for operator confirmation. If the compatible CLI, handoff
evidence, or required live inputs are incomplete or unavailable, offer inspection
and resolve the missing evidence before proposing a launch.

- **1 — Recommended wave.** Show the recommended brief identities, any shared
  parallel companions and their project playbook, the separate wiki later
  observation track, and why other briefs were excluded. Keep a safe wave of A
  and B when excluded C overlaps A. Show a sequential recommendation and its
  blocker when the planner reports sequential mode.
- **2 — Top single brief.** Show its exact identity from `topSingle`.
- **3 — Inspect or adjust.** Inspect the blockers or apply operator changes
  to the planning inputs and present the resulting card.

When the next lane is empty or all entries are blocked, state the planner's
reason and specific blockers. Offer only option 3 with no selectable dispatch
target. A single digit selects an available option on the current card. For
option 1 or 2, read back the current lanes, brief identities, dependencies,
overlap within the selection, and live Driver ownership. Before confirming
either dispatch option, compare each selected brief with every active Driver's
`briefs/now/` brief in the same project using `overlap-check` and the project's
parallel companion rules. If a pair conflicts, active scope cannot be verified,
or other evidence changes, show the blockers and present a refreshed card
before seeking confirmation. Obtain explicit confirmation and verify each
applicable phase grant before launch. The decision card, the digit and the
wiki later observation track carry no dispatch or promotion authority.

## 3. Dispatch or relay once

Use the [CLI efficiency playbooks](references/cli-efficiency.md) to write the bound phase brief, keep terminal dispatch short, and select qualified client controls.

1. Verify the dedicated worktree root against registered Git worktree and actual branch/HEAD for the phase. Verify Driver/runtime eligibility, the relevant grant and any separate host, authentication, external-run or spend authority. Bind the exact permitted invocation or reply and a request identifier to the verified change, phase, worktree, plan/candidate as applicable, and target session. Keep this launch record in approved private evidence.
2. For a new launch, use the adapter to start in that worktree and verify pane, terminal, actual working directory and live Driver session. Initialize SSH support only when the selected route requires it, using the operator's already approved host-local SSH agent or launcher. Check from the intended session that the expected agent is usable, without exposing credentials or copying SSH material into notes. Preserve argument boundaries and use the client's literal input or private request channel. If start is uncertain, arm the observation for the potentially active Driver in this turn and reconcile it before any phase relay. [Herdr example](references/herdr.md)
3. Read back the target immediately before relaying the request. Submit once and verify delivery by observing the request identifier or matching accepted native request plus the expected change, phase and session. A transport acknowledgment, idle label, silence or timeout alone proves neither receipt nor rejection. Treat unknown launch or delivery as potentially active. Inspect the original pane, session, output and relevant repo evidence, and recover that route. Retry only if positive evidence proves the action did not take effect, the original request cannot still run, and the same grant still admits the retry. Preserve the original grant and request identity.

## 4. Arm and monitor in the same turn

1. Immediately after launch or unblock, including uncertain delivery with possible active work, arm and read back a one-shot check before yielding. Bind it to that Driver and request, with the next check within the remaining observation and grant boundaries. Retire or supersede a prior timer only by its exact ID and confirm at most one outstanding check. If arm delivery is uncertain, inspect the scheduler before attempting another arm. A timer firing consumes that check; reject stale callbacks for an older binding. Use an earlier check when close to a deadline or after an unblock.
2. At each wake, inspect the same Driver session, worktree and authoritative phase evidence. Compare actual progress, restrictions and remaining budget. Continue ordinary waits, bounded diagnostics and routine authorized recovery internally, with a concise progress report and a read-back rearm in that turn. An idle pane, tool failure, passing local gate, PR wait under a held grant or a delay alone does not establish a stop. Avoid repeating a delivery or spending again merely because an observation timed out.
3. If monitoring fails after launch, preserve the Driver. Recover the verified timer or switch immediately to a verified in-session observe/wait loop for the same Driver; retire any superseded timer by ID when possible and disregard stale callbacks. If no verified route remains, report that monitoring is lost, preserve the active session and evidence, and escalate the unresolved failure. Do not kill, restart, close or duplicate the Driver to tidy the handoff.

## 5. Stop with an exact decision or completion

- Apply the [zero-confirmation default](references/self-improvement-loop.md#zero-confirmation-approach-default) within existing grants.
- Stop advancement at a decision that requires fresh authority (plan approval, bounded local execution, protected finish, spend/external action when required), a material scope or safety change, exhausted budget, an operator stop, or an unresolved identity, ownership, evidence or monitoring conflict. Verify the exact guard/observation that reached the boundary and distinguish missing approval from an approval already held. Retain the remaining grant and any narrower restrictions. If authorized work is still active and a verified monitor remains available, maintain observation until it settles or the operator explicitly takes over.
- Use the [Decision Card](templates/decision-card.md) with exact change, phase, plan/digest or candidate as applicable, evidence, current authority, remaining restrictions and numbered choices. Put the recommendation first. Relay only the chosen, unambiguous reply against the same still-current identity. Recheck evidence and authority before relaying; material drift requires a new decision. After an authorized unblock, rearm in the same turn.
- Claim terminal completion only when applicable delivery evidence, integrated/archived state and required cleanup readback agree. If cleanup or acceptance is pending, retain the exact pending phase. Retire the exact timer and read back its absence on terminal completion. At a governance stop with no active authorized work, retire the exact timer and read back its disposition.

## 6. Read the Driver handover and update the brief

Keep the 180–360 second one-shot fallback and use early [Herdr](references/herdr.md) or [Orca](references/orca.md) wakeups only for a qualified Driver and phase. At each wake, read the private `driver-handover.json` first. Use the qualified pane adapter for liveness or crash checks when the record is missing, malformed or older than the active check interval. Check the selected Driver with `node scripts/wiki.mjs reconcile --change-id <id>`. When governance requires live GitHub evidence, use an explicitly authorized `--online` check or equivalent independently verified provider readback. Keep `overlap-check` project-wide. Resolve drift before a write, relay or dispatch.

One authorized writer updates the selected [brief checkpoint](templates/brief-checkpoint.md) for durable lifecycle changes and reads it back against authoritative evidence. Use the linked wiki checkout and the wiki CLI's path-scoped `--commit` for authorized lane transitions. The static Dataview boards derive their state from brief files. Pass the approved private `RECORDS_ROOT` to `wiki.mjs runtime-state` for intermediate Git heads, PR and CI progress, run handles and next-action notes. Read those observations via `view` or `reconcile`. Reconcile an interrupted update against the exact selected brief before another dispatch.

Use the [Driver handover contract](references/handover.md) for private schema and CLI details. A valid handover or decision is an observation. Verify the separately held approval or grant before using it.

## 7. Close a wave and verify continuation

For an explicitly adopting project with separate phase authority, follow
[ordered publication and batched closure](references/wave-train.md#ordered-publication-and-batched-closure).
Drivers may prepare concurrently. Publish one reviewed implementation at a time
and reconcile one protected archive PR after at least two implementation merges.
Verify each member's receipt, archive, promoted specs and explicit issue closure
before treating the wave as accepted.

Run the [mandatory seven-question retrospective](references/self-improvement-loop.md#mandatory-end-of-wave-retrospective) after every wave.

Follow the [bounded Wave-Train contract](references/wave-train.md) from an
explicit train entrypoint or separately authorized train continuation. For an
adopted Wave-Train, run the end-of-wave Friction Miner and retain its recap
before any successor. For manual continuation, use the Decision Card, live
checks and applicable phase grants. The standalone Markdown handoff supplies
the evidence for a manual card when the wiki runtime is unavailable.

For a Wave-Train, recheck live authority, the pause file and safety before
claiming and before dispatch.
Claim one wave durably, submit once through a qualified fresh Supervisor route,
and reconcile any uncertain launch before another dispatch. Only eligible
operational candidates can advance under the promotion flag and all delivery
gates. Governance observations stay in Later for human review.
