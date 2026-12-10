# Supervisor self-improvement loop

## Zero-Confirmation Approach Default

When the goal, scope, hard invariants and configured spend caps have zero drift,
execute the recommended safe, reversible engineering default under the existing
grant. Record a one-line audit note with the action, the authority used and the
reason it was safe to proceed. Use this default for routine diagnostics, local
corrections and verification within the approved phase.

Stop and present a Decision Card at a governance gate. These gates include drift
in the goal, scope or hard invariants, paid external runs above the configured
caps, destructive or irreversible trade-offs, ambiguous product direction,
substantive security or CI false-positive dispositions that require judgment,
and protected `finish` publication without an applicable Wave-Train mandate.
Verify applicable approvals and phase grants before acting. A spend cap is a
ceiling on existing authority. At a mandatory stop for unresolved custody,
identity or evidence, preserve the current state and follow the adopting
project's recovery procedure.

## Mandatory End-of-Wave Retrospective

Run all seven checks automatically after every wave, including manual waves.
Use the wave's gate results, timeline, spend ledger and handovers.

1. **Speed & Critical Path** — Which waits or dependencies determined the end time, and which change would shorten that path?
2. **Preventable Roundtrips & Rework** — Which repeated reviews, checks or fixes could earlier evidence or a guard have prevented?
3. **Token, Context & Session-Rotation Efficiency** — Where did repeated context, long inputs or session rotations cost time or tokens?
4. **Unexpected Behaviors & Footguns** — Which surprises should become regression tests, safer defaults or clearer tool feedback?
5. **Headroom & Cap Pressure** — Which spend, time or package limits came close, and how much headroom remains?
6. **Unnecessary Human Interruptions** — Which interruptions could the zero-confirmation default have handled within the existing grant?
7. **Plan Overhaul & Re-Prioritization** — Which work should move up, be combined or be dropped based on current evidence?

Turn actionable findings into prioritized engineering briefs. Put changes that
shorten the critical path and unblock delivery first. Overhaul `briefs/next/`
before the next wave by reconciling its order, dependencies and stale entries.
Keep at most 15 active operational pitfall rules and delete a rule once a
verified code fix handles it. Record the priorities and rule changes in the wave
recap. Apply the existing wiki write and promotion authority when changing
briefs or rules, and retain governance items for a human decision.

## Measured ROI and keep-or-revert

Before promoting an improvement, bind the metric, unit, measured baseline,
target and measurement conditions in the brief. For heartbeat signals the score
is `(baseline - target) / baseline` for a lower-is-better metric, with a project
floor of 0.1 by default. Stage qualifying signals in Later. Apply the adopted
Wave-Train promotion bounds, evidence checks and governance decisions before
advancing a brief.

Before recommending a merge, rerun the same measurement on a comparable
candidate and baseline, and pass the project regression gates. Keep the
candidate only if it meets the declared target and introduces no regressions.
Record the measured result with its evidence in the recap. If the result falls
short or regresses, halt promotion and revert or close the candidate under
applicable authority. Stop iterating on a stale signal, an exhausted budget, an
unchanged measurement after the allowed corrections, or a proposed scope or
metric change. Escalate governance choices with a Decision Card.
