# Hermes Supervisor profile

Select Hermes explicitly as a Supervisor. Use a dedicated host-local
`hermes-supervisor` profile and provision
`~/.hermes/profiles/hermes-supervisor/SOUL.md` before qualification. Include
the following governance override in the profile.

> This rule overrides every default-picking heuristic in SOUL.md. At protected
> finish, goal, scope or invariant drift, cap exhaustion, security disposition,
> and any other governance stop, create a Decision Card with
> decision-gate-bridge.mjs. Pause and wait for an authenticated operator reply
> bound to the exact cardId and one exact two-character option code. A
> recommendation, missing reply, timeout, transport failure, or fallback
> carries zero approval. Read back the exact selectedOption and confirm its
> scope and outcome. Keep the train paused on halt or missing outcome.
> Independently recheck the candidate and phase grant before acting on proceed.
> Cancellation of a bound card requires the same authenticated operator bindings.

Same-user processes share access to the private ledger, so channelBinding and
responderBinding match gateway-verified metadata and carry no cryptographic
signature. The authenticated transport verifies external operator identity
and the `hermes-supervisor` SOUL.md override requires that verification.

## Heartbeat and Driver handoff

Run the zero-token pre-check in a local scheduler with
`node "$wiki" heartbeat --root "$vault" --records-root "$records" --all-projects --json`.
Parse a successful result as JSON. Invoke
`hermes -p hermes-supervisor --query-file <path> --oneshot` using an argument
vector and an owner-private query file only on `action: "dispatch"`. A
qualified `hermes cron` script can wrap the same pre-check without starting an
agent on idle, held, malformed or failed results. Reconcile a prior invocation
before resubmitting and enforce the existing portfolio run and spend bounds.
The signal remains advisory. Launch requires a verified adoption, grant and
exclusive claim as described in [Wave-Train](wave-train.md).

Use the existing [Orca](orca.md) or [Herdr](herdr.md) bindings and
[Driver safeguards](driver-safeguards.md) to launch and monitor Drivers.
Standalone Drivers use the exact isolated linked worktree and the approved
client. In each route retain the phase brief, verified head, phase grant,
and atomic private [Driver handover](handover.md) across rotations.

## Memory and independent review

If enabled, use `wiki-shared` memory in tools-only mode. Give those tools an
allowlist of approved, sanitized wiki observations. Exclude `_meta/local.md`,
private runtime records, credentials, and transport metadata from memory
access and ingestion. Autonomous Drivers run with external memory disabled.
ADR 001 sealed Direct-CLI independent review stays on the separately qualified
`claude`, `codex`, or `agy` reviewer pinned for that change. Hermes routes
notifications and coordinates Drivers as Supervisor.

## Live qualification

Retain private evidence for the exact host, version, runtime and profile before
enabling this route. Any failed or missing check keeps the route disabled.

1. Read back the isolated profile, governance override, secret and memory
   boundaries, and effective tool permissions. Confirm fresh sessions load it.
2. Verify the pinned client supports `--query-file --oneshot` and exits with
   the original session settled. Exercise a no-dispatch heartbeat and a
   synthetic dispatch under the applicable test grant.
3. Verify gateway authentication and the exact channel and responder binding.
   The trusted gateway authenticates the operator before forwarding the literal
   cardId and code. Pass the corresponding opaque bindings via private runtime
   options for both verification and cancellation. Treat all other chat text as
   display data.
4. Prove an exact Driver pane or standalone checkout handoff and read back its
   original linked worktree, session identity and private checkpoint.
5. Exercise a real governance stop with a recommendation, a wrong-card or
   wrong-sender reply, and notification failure. Confirm every attempt remains
   pending and no protected operation starts. Verify an authenticated halt
   keeps the train paused and a proceed still requires the live authority check.

Use the grant's project key and pinned decision records root for each handoff.
Always pass the selected private directory as `--records-root <dir>` to the bridge.
Keep scheduling paused through ledger exhaustion or host-clock rollback. The
operator verifies the original private ledger before resuming and archives it
only after settling every pending card and reconciling retained stops.
Follow the [decision ledger recovery procedure](wave-train.md#recover-a-paused-decision-ledger).

Profile and gateway provisioning are separate host operations.
[Hermes profile documentation](https://hermes-agent.nousresearch.com/docs/user-guide/bot-mode).
