# OpenSpec operator runbook

For a [second opinion](openspec-review-configuration.md#optional-second-opinion), verify the implementer family and both runtime pins. Check the two-invocation estimate per packet before reservation. Require both receipts during replay.

The packaged [CLI efficiency playbooks](../skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md) cover bound phase briefs, targeted verification, and qualified client controls.

See [external AI roles and backend setup](configurable-backends.md) for explicit role settings and route dispositions.
Confirm setup's exact external bytes separately from any profile update.
Match qualification to the current runtime bytes before admitting a pilot.

Use the [OpenSpec 2.4.2 prerequisites](openspec-installation.md) on Node 22.20.0+.
When inspecting opted-in guidance with `openspec lifecycle actions`, preserve
the same gates and authority checks as for router chaining. Archive awaits a
separate `openspec-delivery finish` grant.

For [optional presets and dedicated checkouts](openspec-installation.md#optional-presets-and-dedicated-checkouts),
verify the reviewed revision and binding before dispatch. Stop on a broken
store. If `openspec update --dry-run --json` returns `asks: true`, route the
prompt to the operator before any update. For read-only readiness alone,
apply the [verified Windsurf route exception](delivery-operations.md#supervisor-readiness) for OpenSpec 2.4.2.

## Records and scratch retention

Run `node "$delivery_cli" records-paths --repo REPO --project PROJECT --change CHANGE`
to inspect paths before creating records or preparing a review. Use the same
project and root selections for capture, review, finish and prune. The command
reads paths and Git registrations without creating any directories.

| Purpose | Linux and macOS | Windows |
| --- | --- | --- |
| Config and `host.json` | `~/.config/openspec-delivery/PROJECT` | `%APPDATA%\openspec-delivery\PROJECT` |
| State and `changes/CHANGE` | `~/.local/state/openspec-delivery/PROJECT` | `%LOCALAPPDATA%\openspec-delivery\PROJECT\state` |
| Cache with `worktrees` and `trash` | `~/.cache/openspec-delivery/PROJECT` | `%LOCALAPPDATA%\openspec-delivery\PROJECT\cache` |

Absent Windows selectors fall back independently to
`%USERPROFILE%\AppData\Roaming` and `%USERPROFILE%\AppData\Local`.
`--config-root`, `--records-root` and `--cache-root` select full project roots.
Each takes precedence over its corresponding `OPENSPEC_DELIVERY_CONFIG_ROOT`,
`OPENSPEC_DELIVERY_RECORDS_ROOT` or `OPENSPEC_DELIVERY_CACHE_ROOT`, then the
namespaced `XDG_CONFIG_HOME`, `XDG_STATE_HOME` or `XDG_CACHE_HOME`, then the
platform default. `--host-config` takes precedence over
`OPENSPEC_DELIVERY_HOST_CONFIG` and the standalone default. Select an existing
host in a legacy `host-configs` directory with `--host-config`. That selection
retains the original hash pin and reports its legacy location.

Use owner-private directories and files on Linux and macOS (`0700` and
`0600`). On Windows, private-path checks use ACLs. Default and environment
paths must be in the user's profile locations. Public or UNC paths require
explicit pins and still need custody checks. Set `git config core.longpaths true`
in the repository before creating verification worktrees on Windows.
For native Windows plan freeze, keep the retained planning and validation
inventory in repository-relative POSIX form. Native CLI artifact paths are
checked against the registered change directory before the guard matches
those keys and verifies artifact hashes and modes.

`node "$gate_capture" --input INPUT` captures the exact commit and its
repo-relative gates. With no pinned `checkout`, it creates a private detached
snapshot and scratch home under cache. With no pinned `output`, it seals a
uniquely named record under the change's `gates/` directory. Record any
dependency setup in `bootstrap` and declare only known generated paths in `generated`. Keep
the evidence and its reported hash when passing a candidate to review.

Protected finish checks archive, receipt and writer settlement before moving
owned scratch to `trash/obsolete-CHANGE-*`. It preserves untracked and ignored
files before removing a registered verification checkout. Gate capture
quarantines scratch once it seals the result or failure, keeping both available
for diagnosis. Finish reports cleanup as pending when evidence or custody
is uncertain.

```text
node "$delivery_cli" prune --repo REPO --project PROJECT --target refs/remotes/origin/main --dry-run
```

Omit `--dry-run` to remove eligible entries. `--ttl-days` defaults to seven.
Use a protected tracking ref that already contains the integrated archive.
Prune checks the first-parent archive receipt and its Git ancestry, age and
branch/worktree activity. It retains active or unverified changes, legacy
locations, unsafe paths and standalone config. The command makes no remote
requests.

The [workflow](openspec-workflow.md) defines repository authority. Read the
integrated parent of the selected plan to determine the applicable policy.
The root `openspec-proposal: propose-to-finish-ready` marker applies prospectively
after integration. Retained plans keep their existing mode, policy and
approval. Installation does not select the workflow in another repository. Use the
[visual tutorial](openspec-operator-tutorial.md) for exact replies and the
[review configuration](openspec-review-configuration.md) for integrated policy,
review budgets, host pins and harness bindings.

An adopting integrated parent's `propose-to-finish-ready` policy requires the
authorized proposal `prepare` call to seal the brief in private records before
planning. Carry that seal through strict validation, independent charter review
and the plan-only commit. The `brief-continue` command verifies the frozen
inputs, exact outcome, scope, invariants, non-goals and retained budget
observation, then returns local approval and a bounded grant with no finish
authority. It does not itself dispatch work. The grant records the remaining
review ceiling; later reviews still require normal ledger admission and its
configured cap. A mismatch or exhausted ceiling stops.

For a content-bound Goal-First card, use `contentApproval: true` when
displaying and replaying it. A clean rebase requires matching covered bytes and
integrated policy markers. Legacy approvals stay SHA-bound; exact-head gates,
candidate review and finish still bind the new SHA. If finish inherits a review
through a verified rebase, report the reviewed SHA, the successor SHA and the
lineage proof. If lineage fails verification, obtain ordinary independent
review at the successor SHA. Direct non-journal
delegated authority requires a separately matching runtime assignment.

## Prepare, approve and deliver

Before wiki dispatch, verify the vault and [private records](delivery-operations.md#fleet-status). Hold on ambiguous paths, unreadable intake evidence or legacy associations even when a brief has no intake markers. Never transfer an admission by copying a runtime pin.

1. Use `$openspec-next inspect <full-change>` in Codex for P1–P8, exact HEAD,
   stopping predicate and evidence paths. Use `/openspec-next inspect
   <full-change>` in Hermes or a direct Claude install. For a marketplace
   skill in Claude Code use its `/openspec-development:` namespace. Inspect
   performs read-only checks. Resolve a missing or drifting prerequisite or
   reviewer through its qualified route before execution.
2. For a new change enter `/openspec-propose <slug>` or `/goal draft` with
   the goal or a readable note. The Driver verifies the baseline,
   chooses mode, generates the change name once, prepares the isolated
   checkout, and uses native planning. Include applicable native validation,
   issue readback and independent charter review. An opted-in and authorized
   proposal freezes one plan-only commit. For a verified `propose-to-finish-ready`
   parent, validate the sealed brief and charter, then continue only after the
   exact matching brief-bound approval and local grant are verified. Other
   policies retain their required approval card. Append `draft only` or `no commits` to preserve the uncommitted stop.
3. Where an approval card is required, reply `changes: <feedback>` to revise within scope, `approve` to approve
   the displayed freeze only, or `approve and run` to also record a
   separately bounded local grant. A replacement freeze needs its own card.
   If identity, reply context or a prior handoff cannot be verified, use the
   explicit exact-identity approval and grant route.
4. After approval-only, use `$openspec-next <full-change>` with the bounded
   local grant. Under the selected policy local delivery works through
   eligible native scope, executable gates, exact independent review, and
   previewed commits and task progress. Retain restrictions such as
   `group 1`, `no commits`, and `keep the worktree`. Preserve original
   settlement evidence and finite budgets across corrections.

At a verified checkpoint use the footer's starter and concrete paths. Follow
the [Codex CLI launch and approval guidance](openspec-operator-tutorial.md#codex-cli-launch-and-approvals)
for the launch template, writable-root check and approval troubleshooting.
Read back the original grant, HEAD, plan digest, ownership and settlement before
resuming. For a qualified Herdr relay, use the separately authorized
[checkpoint rotation](../skills/software-development/openspec-delivery/references/operator-workflow.md#read-only-status-and-checkpoint-relay)
with the predecessor preserved through successor acknowledgement.

## Launch independent review

Before reserving a run, inspect [review limits](../skills/software-development/openspec-delivery/references/delivery-policy.md#inspect-review-limits) with `node <delivery>/scripts/delivery-cli.mjs policy-context --change <id> --phase execution --json` from the checkout root. Check the returned parent and host digest against custody records. Missing balances require independent verification. This local observation cannot authorize a launch.

Use the proof level derived from the verified integrated plan parent. An
explicit receipt-only level still requires every packet receipt and zero-waiver
acceptance. Retain the level with the exact reviewed revision and host pin.
The one-file compatibility probe has its own authority and evidence contract.
For a targeted PR fix after a checkbox-only child, preserve the reviewed parent
and its gates, the child and its original failing check runs and passing local
gates, and the fix head with its exact passing gates and one independent delta
packet. Use full exact-head review when the targeted scope fails admission.
See [Direct-CLI independent review](claude-reviewer.md).

For Codex Auto-review under adopting integrated policy, prepare and check
the sealed export offline. Set `review_cli` to the absolute packaged
`scripts/review-candidate.mjs` path and replace the uppercase operands with
absolute paths. Run the selected line as a standalone Node command.

Pass the retained token authority template to `--prepare --template TEMPLATE`
to derive private admission and cost-control records. Preparation sizes the
packet inventory against prior reservations and the remaining rounds. An
explicit approved admission can be checked in place.

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
node "$review_cli" --mode approach --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

The live launch sends scoped export packets for
paid inference under the exact phase and cost authority verified by
`ADMISSION`. Codex still applies its permission checks. Replay the sealed
result offline before reading back acceptance. See the [reviewer runbook](claude-reviewer.md)
for inputs, inherited single-run authority and replay.
If automatic candidate execution reaches a lower review cap, a signed
extension can raise that cap within the original integrated limits and
existing ledger. Follow the [signed extension procedure](openspec-review-configuration.md#signed-execution-cap-extension).

The ledger reserves full invocation bounds before launch. Under token
accounting, verified native usage reduces only the corresponding hold.
Unreported and unlaunched packet holds carry into the next admission, and
malformed telemetry retains the full reservation. For frozen USD plans, apply per-packet
settlement only when at least one cost is reported and every reported cost
verifies. Launched packets without costs retain their holds, and unlaunched
packets in a settled halted run incur no charge. If any reported cost is
malformed or unverified, or if no costs are reported, retain the full
reservation. Eligible verified framing or
transport retries and unchanged Cycle-1 approach resets consume the separate
automatic recovery allowance. Other retries retain their distinct-grant rule.

### Recover a Claude failover

Keep the private ledger root, including `.failover-<hash>`, `.failover-anchor-<hash>.json`, the active run marker and primary settlements together. Verify each `failoverCommitment` against the retained chain before readmission. Hold the full packet amount for uncertain charges. On interruption or mismatch, stop and reconcile with the operator. Deleting locks, regenerating admission or rotating the host cannot restore spend authority. Retain launch evidence and independent expectations for offline `--verify` after removing the credential file.

## Finish and recover

After exact-candidate finish readiness, enter
`$openspec-delivery finish <full-change>` in Codex. This authorizes named
branch publication and protected implementation and record-only closure PRs,
integrated gates, receipt/archive, acceptance-bound issue closure and verified
dedicated-worktree retirement. Direct target push, force, bypass, branch
deletion, release, profile writes and subsequent changes require their own
authority. From another host use the equivalent activation syntax above.

1. Capture current target, exact reviewed PR head, official protection and
   rulesets, mergeability and review status. Inspect external trigger
   inventory immediately before each authorized push, PR event or merge.
   Only an exact verified $0 standing match under the integrated policy can
   proceed on standing authority. A separately authorized bundled finish
   grant can cover named events at their verified cost. Reserve each event
   by chapter and exact head before activation. Other paid or unknown triggers,
   external tests, retries, previews and tunnels need their own permission. See target,
   cases, approved built-artifact exposure, cost or credits, and one run
   before approving. Use loopback for local try-out. For an authorized
   tunnel, expose the built artifact only and verify immediate teardown.
2. Watch applicable required checks within the retained deadline. A pending
   optional app suite does not hold required protection. Resolve a stalled
   optional suite by recording an exact disposition or separately
   authorizing one retry. A bundled retry entry covers one verified transient
   $0 failure when the same check passed in a verified equivalent push run
   for the identical SHA. A required failure, unknown protection, human
   review, changed head, failed deployment or elapsed deadline pauses. Review
   the exact preview at the displayed URL when declared.
3. When the footer asks for `continue`, reply in the verified finish context.
   The Driver checks the same exact PR/head and grant against a new
   remote readback. Preserve the original deadline and restrictions. If it
   expired, authorize a new bounded wait for the same PR and head. A changed
   head needs fresh applicable gates and review and a matching grant.
   For a scoped PR fix after a zero-waiver review, verify the exact reviewed
   ancestor, ordered fix range and independent final-head disposition with
   complete coverage. Retain the lineage through integration and archive.
   Use full exact-head review when the targeted evidence is insufficient.
   Unknown write outcomes require readback before any retry.
   An adopting low-touch Goal-First finish grant with a bounded
   `remediationBudget` can reserve one genuine in-scope logic or custody fix.
   Retain its original failed-check readback, held review-ledger reservation,
   regression gate and zero-waiver independent delta review. Preserve the
   completion record for readiness and finish replay. The held review amount
   remains charged while the actual review seeks its normal ledger admission,
   so extra available budget may be needed. A changed scope, planning edit,
   weakened safeguard, uncertain classification or false-positive disposition
   stops the automatic path.
4. Once protected merge is verified, run the declared integrated gates on
   the actual containing revision. Prepare the receipt and record-only
   archive with dependencies installed in that checkout. If a linked worktree
   lacks the archive helper's YAML dependency, run `npm ci` there or create a
   prepared worktree with `scripts/worktree-lifecycle.mjs create --link-node-modules`.
   Keep archive mutations within the authorized closure checkout.
   Route any non-archive changes through ordinary implementation
   review and integration before preparing a record-only closure. Run full `npm test` on the exact archived tree using the packaged
   disposable gate procedure. A qualifying schema-2 record-only closure may
   instead use the verified complete archive-only tree comparison, byte-identical
   relocation, receipt lineage and exact closure gates when the integrated policy
   permits it. Otherwise obtain a fresh independent factual review bound to the
   closure SHA after closure gates and before publishing the closure PR. Every
   factual closure review, including an elective review, uses a distinct session,
   packet and JSON. Check receipt facts, evidence lineage, gates and the complete
   archive change. Use a factual
   issue link and explain that the issue will be closed explicitly after
   protected merge and archive readback. Automatic closure could precede that
   evidence. Verify the accepted receipt, close explicitly, and read back the
   issue state. A failure pauses for
   evidence, repair or revert within its own authority.

For an explicitly authorized schema-3 operator-waived closure receipt, retain
the exact-head review with findings and bind the waiver and inline
`deferredItems` to the independently retained direct-edit authority. The
waiver covers the named implementation findings. Keep exact candidate and
integrated gates and obtain fresh factual review of the archive closure.
Earlier archived receipts replay under their original interpretation.
5. Reconcile all verified dedicated worktrees from this and earlier runs.
   Remove individually without force only when the fresh preview permits it.
   Recheck registration and path absence and retained refs after each removal.
   Leave locked, dirty, ambiguous or retained worktrees in place. A repeated
   finish resumes pending cleanup and preserves accepted archive and issue
   evidence. Start from the primary checkout and retained records if the
   original checkout has already been removed.

The packaged [protected finish reference](../skills/software-development/openspec-delivery/references/integration.md#protected-finish-checkpoints)
defines the evidence passed to the read-only helpers.

## Optional profile sync

After applicable publication or accepted integration with deployment
inapplicable, `$openspec-delivery sync-skills <full-change>` presents the
update for a named client/profile, immutable source revision and selected
scope. Give an explicit separate authorization for that selection. Perform
the approved update in an operator-controlled session outside the project.
For scanner-managed Hermes packages use normal hub discovery and scanning.
For reviewed native Codex copies use
`npm run install:local -- --update --client codex --user-home "$selected_user_home"`
from the named revision. Use the operator-approved absolute user-home path.
Preflight collisions and check installer scope before proceeding. Use the
regular backup behavior. Keep backups outside discovery, compare the full
installed package bytes and current top-level and applicable upstream
`metadata.version`, then load the updated skill in a fresh session. If a
scanner or collision check blocks the path, preserve the installed copy and
report the cause. For rollback, review and restore the intended backed-up
copy from an operator-owned context, then repeat the inventory and fresh-session
verification. Pin upstream sources by commit and preserve provenance.

For repository development in Hermes, use `skills.write_approval = true`,
`skills.creation_nudge_interval = 0`, `curator.enabled = false`, and
`auxiliary.background_review.enabled = false` in a selected scratch profile.
These settings protect actively edited canonical packages against unintended
skill writes and automatic maintenance. A curator lock or a change to live
profile settings requires its own operator action. Use scratch homes and
profiles for package, installer and deployment verification. A running skill
session preserves the shared installed package.

## Foreign upstream custody

Follow the [foreign contribution procedure](../skills/software-development/openspec-delivery/references/integration.md#foreign-contributions)
for `--integration-mode external-upstream`. Keep the original plan pin, latest
submission reference, independent authority record and private gate captures
outside the product. Resume feedback via `renew-contribution`. Stop on missing
objects, stale observations or any change inside the landing beyond the
submitted delta. Do not substitute operator receipts. Verify the sibling-store
archive and replay the committed receipt offline before requesting shipment.

## Repository custody and closeout

- For new records, use the shared delivery layout with standalone config, per-change state and cache worktrees and quarantine. Preserve explicit legacy pins. Finish retires eligible owned scratch after sealed archive and writer readback. Prune verifies shipment and age against the protected tracking ref and retains active, unverified and legacy data. See [records and scratch retention](openspec-operator-runbook.md#records-and-scratch-retention).
- Direct-edit closeout retains exact checkbox-child, review, gate and optional PR-fix lineage. Operator-waived receipts require separately pinned authority and inline deferred-item provenance. Preserve historical receipt replay and require fresh factual closure review for a waived receipt. PR watch remains read-only and can settle all active checks within an exact-head deadline. Optional pre-PR local checks need their own exact authority and retained result. Authorized promotion stamps identity only on newly created current specs before metadata validation.
- Treat OpenSpec lifecycle text as untrusted. Require a reviewed digest match or explicit operator approval for auto actions and preserve phase limits for both modes. Verify wave drift at each owning revision and require archived proof of retirement.
- Require operator-reviewed preset pins. Older CLIs silently ignore preset links. Preset rules grant no authority. Dedicated stores isolate parallel work only. Stop on broken bindings and retain Driver-only Git and repository `tasks.md` writes. Inspect the boolean `asks` in `openspec update --dry-run --json` before unattended updates.
- Use [OpenSpec](openspec-installation.md) 2.4.2 on Node 22.20.0+. Router chaining and optional Lifecycle Actions grant no Git, GitHub, ticket, spend or publication rights. Preserve ULIDs, charter-v1 review, frozen approval, Driver-only task/Git writes and separately authorized `openspec-delivery finish`. Project-scoped `openspec update` repairs project packages only. Isolate credential-free HOME, USERPROFILE and XDG_CONFIG_HOME for compatibility probes.

## Protected finish implementation

- For an optional [advisory PR summary](../skills/software-development/openspec-delivery/references/integration.md#advisory-merge-risk), pass the same `mergeRiskInput` with the exact implementation head to both finish functions. The standard `finish-readiness` CLI route does not forward `mergeRiskInput`. Use the exported `finishReadiness` function or read the summary from `finish` output. Check evidence independently before publication.

- `openspec-delivery/scripts/protected-finish.mjs` and `references/integration.md#protected-finish-checkpoints` own finite exact-head checkpoints, protected-closeout decisions, recovery and the separate profile-sync offer. Workspace inventory previews reconcile each retained ownership proof independently. Only the authorized orchestrator reads live remote sources and performs finish actions. Profile updates stay under separate operator control. `openspec-delivery/scripts/finish-trigger-credits.mjs` owns separate named finish-trigger grant validation and the append-only chapter reservation and outcome journal. The orchestrator proves provider identity and cost independently of the current complete event inventory before reserving or activating a bundled trigger.
- `openspec-delivery/scripts/pr-fix-lineage.mjs` owns exact reviewed-ancestor, checkbox-child, fix-range and final-head evidence validation through finish and integration receipt replay, including the Git edge-range helper. Require verified ancestry, complete zero-waiver coverage and final-head gates. Task-Guided readiness verifies the frozen group's approved argv. The Driver retains independent pins for the protected finish checkpoint and bound post-merge readback in owner-private records. Archive replay derives gate authority from the checkpoint's anchor and verifies the exact integrated run path and hash from that readback. The ordinary exact-head review path remains available when lineage cannot be verified.
- The adopting low-touch finish route can reserve one bounded Goal-First PR logic or custody remediation against an unsettled host-pinned spend hold. The lineage helper verifies the changed regression test, exact-head gates, independent delta review and original grant on replay; a consumed cycle is not reset. The actual review still requires its own ledger admission.
- An explicitly adopting `propose-to-finish-ready` parent can seal a brief and issue a local-only continuation after matching validated and reviewed freeze evidence. Token-funded brief continuations bind independently verified planning charges and holds to the original change ledger. Content-bound Goal-First approvals can be rebound only after verifying both parents and covered content; legacy approval and exact-candidate evidence remain SHA-bound.
Resolve brief-continuation accounting from the integrated plan parent. PR watch accepts `--repo OWNER/REPO` alongside its input record and rejects conflicting repository identities while preserving read-only exact-head polling.
PR watch retries up to two consecutive transient GitHub poll failures within the existing deadline. A successful poll resets the count. Permanent read errors fail immediately.
The `pr-watch` JSON field `observations` counts observe attempts, including failed attempts. A permanent failure on the first attempt reports `observations: 1`.

The Windows shim version probe uses the same native Job Object supervisor source as independent review. Keep the two package copies byte-identical.

Verify consolidated and historical reviewer runtime inventories against their own retained digests. Resolve post-worker observations only from a file in the verified inventory.

## Optional cross-critique

After two independent sealed Round-1 reviews of one snapshot, follow the [cross-critique procedure](../skills/autonomous-ai-agents/autonomous-implementation-review/references/worker-handoff.md#optional-cross-critique). Opt in with `review-cross-critique.mjs --cross-critique` only under separate launch authority. Keep sequential second opinions separate. Check the two-call allowance and one-round cap together. Cross-critique consumes 1 candidate round, 1 review, and 1 packet (2 invocations) under versioned accounting, so two separately reserved Round-1 reviews require `maxRounds >= 3`. Legacy USD packet caps count both invocations.

Verify `cross-critique.json` with `review-cross-critique.mjs --verify-cross-critique`. Agreement skips both calls. Escalation requires an operator decision on the side-by-side evidence. Stop on a missing artifact, unknown settlement or existing claim. Preserve the permanent claim, ledger and active marker if present, including after publication failure. Never retry by changing output or records roots.

## Operator recovery

Run the installed delivery CLI with `recovery --input QUERY` for text or append
`--json`. This read-only preview grants nothing. Supply verified `held` observations
and optional `additions`, for example `{"corrections":2,"rounds":2}`. At three
corrections and four planning rounds this proposes five and six. If the shared
review counter also binds, name its increase separately. Check held charges,
remaining minutes, deadline and non-cycle stops before requesting a decision.

1. Preserve the active identity, original verifier, full history, previous plan,
   local draft and every reservation. Require independent acceptance of an
   integrated recovery revision outside the subject change. Verify the original
   replay and mapping before admitting older exhausted histories.
2. Follow the [private recovery protocol](../skills/software-development/openspec-delivery/references/operator-recovery.md).
   Obtain a separate signed single-use assessment and explicit disclosure. Charge
   resources before launch, settle verified usage and retain uncertain charges.
   Choose `assess-control` only for an independent read-only inspection of
   existing evidence. The operator signs the commitment to launch zero execution
   review packets before inspection. Use ordinary `assess` when a packet may be
   needed. A zero count on ordinary `assess` records actual usage without making
   that prior commitment. Preserve historical charges on replay.

   Use the same qualified route and full reservation for either form. Omit
   actions, additions and dispositions from `assess-control`. For controls,
   the caller sets `entry.verified` to `true` only after confirming that the
   report shows zero execution review packets. The custody check binds the
   settlement to the sealed `observation`.

   Journal replay checks `entry.verified === true`, the pending reservation ID,
   a valid, unused `assessment.evidence` digest and explicit `actual.packets === 0`
   for controls. Replay does not read the report contents. Retain the hold on
   missing or conflicting evidence.
   Charge actual minutes, packets (zero for verified controls), `runTokens`,
   `changeTokens` and applicable USD; release `invocationTokens` holds in full
   at settlement. Keep packet and cycle ceilings unchanged. A full budget may
   still block the initial reservation.
3. Request only the required cycle increments or a disposition for each eligible
   Low. Show the open IDs on the conditional approval card. Local work needs
   separate matching authority. Never report conditional acceptance as clean.
4. On rotation, read back the same journal head and refresh independent pins.
   Hold on stale evidence, a busy lock, conflicting authority or an uncertain
   action. Do not retry automatically. On divergence suspend new admissions,
   preserve the journal and reconcile under operator custody.
5. For source corrections, record each signed direct successor with unchanged
   planning inputs and fresh gate evidence. Close deferred IDs on the exact
   corrected candidate. Reject Task-Guided source recovery before assessment.
   After a signed planning advance to implementation, omit the head only
   for initial dispatch at the plan. Ordinary corrections need room under both
   the source limit and any cumulative limit. Before any correction, bind the
   first descendant and every writer on advance to review or finish. Verify
   unchanged planning inputs and retain the exact candidate thereafter.
   For Goal-First, use signed phase advances in one journal and fresh grants
   for additional reviews. Preserve the shared count through finish. Expiry
   permits exact result verification and evidence-only closure or integration.
   It stops new dispatches and boundary continuation. After protected integration,
   record the signed link from the closed candidate to the verified merge
   and integrated head before archive and separate closure review.
   For planning changes, repair the authorized plan. Revalidate,
   re-review, refreeze and obtain exact successor approval before reusing local
   work. Check every open ID against the closure gate before each publication
   event. Closure removes only that hold.

## After three charter corrections

Keep the stop unless the original budget and verified count both equal three
and the operator authorizes [one exact successor](../skills/software-development/openspec-delivery/references/delivery-policy.md#one-charter-amendment).
Hold serialized custody from reservation through settlement. Retain the first
verified receipt and charge even if the decision or target changes. Withhold
readiness on drift. Reconcile uncertain launches before any further action.
No amendment extends spend, time, implementation, Git or publication authority.
