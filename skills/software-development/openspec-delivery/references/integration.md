# Protected integration and terminal evidence

This procedure is operator-controlled; the package supplies no GitHub writer,
merge queue, distributed fencing or default mutation authority.
Use [evidence-retention.md](evidence-retention.md) for byte-preserving named-gate
output, factual readback provenance, and limits on historical claims.
Use the [protected finish checkpoint](integration.md#protected-finish-checkpoints) for the ordered
decision, bounded wait, and same-head resume under the retained finish grant.

## Before any publication

1. Confirm the real issue and change name when the operator asked to publish a
   documentation or review record. Use `references/ticket.md` for a new issue.
   Specification does not wait on that record. Read the exact objects again
   before writing. Operator-serialize starts and handoffs; finding two sessions
   active on one change blocks both until the operator designates one.
   Assignment is not mutual exclusion. A second change name does not authorize a
   second edit of the same capability spec.
2. Preview exact changed paths and logical batches with `git-commit-message`.
   Only the orchestrator stages/commits under separately explicit authority.
   Preserve a clean committed candidate, actual passing gate output and independent
   review bound to it. No broad staging or unreviewed incidental files.
   When authorized native promotion creates a capability, run the
   [promoted spec identity guard](delivery-runtime.md#promoted-spec-identity)
   before metadata validation and the implementation commit. The pre-promotion
   HEAD supplies the committed delta inventory.
   For single-change finish, use [finish readiness](delivery-runtime.md#handover-and-finish-readiness)
   to verify native outcome completion, requirement promotion and current-spec
   metadata at that SHA. A deficiency belongs in the implementation candidate
   and requires fresh gates and review before first publication.
3. Inspect the actual remote target and current capability specifications. Include
   updated implemented specs in the single-change implementation PR. Apply the
   authorized deferral below for a [Supervisor wave](#supervisor-coordinated-wave-closure).
   Include stable visuals in the implementation PR; proposed visuals remain
   change-owned. Reconcile semantic overlaps even if Git merges cleanly.
   Rebased/conflict-resolved candidates require renewed candidate review and gates.
4. Verify actual protection and entitlement: required review and up-to-date combined
   checks, or a configured merge queue whose CI runs on `merge_group`. Verify direct
   push/bypass restrictions match project policy. If missing, stop for the owner;
   do not silently administer repository settings. Record configuration readbacks.
5. Before an authorized push, check verified external trigger inventory and
   require any distinct single-run reservations under
   [external verification](external-verification.md). Publish only the
   explicitly authorized branch or pull request and verify its
   exact remote head and body after the write. Unknown API outcome requires
   readback, not a blind retry. The pull request is the review record of the
   candidate. Use a plain issue reference when a documentation issue exists; do
   not close a still-unverified request.

### Review before push

Before the first `git push` or `gh pr create`, run the approved local gates and
obtain fresh independent read-only review of the clean committed candidate's
exact SHA. Resolve code, spec and documentation findings locally. Repeat the
required exact-head gates and independent review after any candidate change,
including a rebase or a companion conflict resolution. Check applicable
readiness and publication authority before sending the reviewed head.

Use this push-suppression checklist before every implementation publication:

- Finish all required edits locally while the candidate is unpublished.
- For a published candidate, hold cosmetic wording or formatting edits that
  add no runtime verification signal and do not correct acceptance. Inspect the
  full diff for semantic changes, including test, spec, packaging and workflow
  changes. A factual correction or required fix needs an authorized finding
  disposition and renewed exact-head evidence. Stop if classification is unclear.
- Verify the target, protection, trigger inventory and reservations before any
  authorized write. A hosted-only measurement requires a separate bounded
  grant naming why local execution cannot provide it, the exact experiment
  head, events, spend and deadline. The final implementation SHA still needs
  passing gates, independent review and protected checks.

## Integration and verification

Integrate only the approved PR by the configured protected route with explicit
permission, and only after an independent reviewer that did not implement the
candidate has reviewed that exact SHA and every finding has a disposition.
For a declared deploy preview, the protected route pauses before merge until
the exact-candidate artifact-only preview and separate operator review pass.
Read the exact PR merge state and actual resulting commit/target from
the authoritative remote. Confirm candidate reachability; this helper does not
support squash/rebase mapping. Keep the candidate's evidence immutable.
Delete the branch only after that integrated evidence is recoverable and the
operator authorizes deletion. Review is not that authorization.

Run every required acceptance gate on a named integrated or containing target
revision in an isolated checkout/environment. Record actual revision, environment,
commands, exit statuses and retained output, including failures. Source-only gates
do not establish deployment acceptance. A failure keeps the change open. Update
a documentation issue only when one exists and the operator authorizes that write.
obtain explicit repair/revert scope rather than claiming done or replaying the merge.

Intervening target changes are not presumed irrelevant from path prefixes. When
covered inputs are uncertain, re-run the required gates on a new named target.
Updated receipt evidence must name that actual verified revision.

## Record-only closure and stop boundary

Create a post-merge receipt only after successful named-revision verification.
The closure PR contains receipt/evidence and archive movement only; no unreviewed
product fixes or current-spec changes. Before archiving, inspect OpenSpec's real
CLI help and select its no-spec-update path only when the deltas were already
incorporated and current specs are correct. If current specs differ, stop for
explicit reconciliation and new verification; never overwrite newer requirements.

Run the required local closure gates on the exact closure SHA, including full
project tests on the actual archived tree, receipt structure and exact
archive-path validation. Then obtain a fresh independent
factual closure review bound to that exact closure SHA. Only after those gates
and review may separately authorized publication/integration proceed; verify the
exact closure merge and any authorized cleanup. A changed closure SHA requires
renewed local closure gates and fresh exact-SHA review before publication.

Keep distinct evidence identities: implementation candidate and gates plus its
implementation-review identity/session; integrated verified revision and its
gates; closure SHA and local closure gates; fresh closure-review identity/session.
Never reuse the implementation-review session, packet or JSON, or relabel
implementation/integrated gates as closure evidence. The factual review checks:

- Stored-artifact and original-byte hashes against the retained bytes, including
  decoded-original hashes and lossless wrapper round-trips where used.
- Exact archive identity and byte/mode-identical movement without omitted records.
- Source/claim completeness: every completion claim has the actual named source,
  command/result, revision and provenance; partial/missing/contrary evidence is
  not a pass, and historical failures/rejections remain retained.
- Distinct implementation, integrated and closure identities, with local closure
  gates before fresh independent factual review before authorized publication.

This checklist is an orchestrator procedure. Structural guard checks and textual
or synthetic procedure tests do not authenticate a real reviewer or implement
lifecycle-order enforcement; they do not grant publication authority.
If cleanup is blocked, state that honestly without erasing accepted source evidence.
Close the documentation issue explicitly after authorized integrated
verification, protected closure merge and archive readback. The closure PR
body should explain the timing.

```text
Change <full-change>
Records <verified implementation PR> and <verified documentation issue>.
This PR archives the change and records the integrated gate evidence.
This PR uses a plain issue link so the issue stays open until finish closes
it explicitly after the protected merge and archive acceptance are read back.
```


The receipt is evidence for the named integrated verification, not a prediction
about its own publication. Closure CI checks the closure diff; remote readback
proves the closure merge. Do not open an extra PR merely to attest the previous
receipt PR. Stop at this one change; no next-task dispatch or release is implied.

## Supervisor-coordinated wave closure

Use this operator-controlled procedure only when the verified integrated parent
explicitly adopts it and separate authority covers protected implementation
publication with deferred spec promotion, archive and issue closure for a wave
of at least two members. A single change uses the existing two-PR finish route.
Its readiness, receipt replay and single-change `relocatedPlan` checks retain
their original scope. Use ordinary exact-candidate review of the actual
implementation head, including completed native tasks and committed deltas.
The existing task-completion-child exception still requires current-spec
promotion.

1. Prepare concurrently and publish implementation PRs in order. Verify the
   predecessor's protected merge and required evidence before publishing the
   next PR. Fetch and rebase each unpublished candidate onto verified
   `origin/main`. Union-merge approved `parallel_companions` edits, confirm
   literal version pins and reconcile semantic capability overlaps. Stop on
   planning or scope drift. A changed head invalidates exact-head gates and
   review, even for a clean rebase. Use `Refs #<issue>` on implementation PRs.
   If a published PR becomes behind or a write outcome is ambiguous, reconcile
   the original PR and grant before any retry or additional push.
2. After every admitted implementation PR merges to `main`, pin the shared
   integrated base. Verify each member's exact reviewed and merged candidate,
   plan and committed deltas, passing integrated gates, and distinct issue.
   Require a separate bounded closure grant naming the repository, base, ordered
   members, promotion scope, required gates, trigger limits and permitted
   publication and issue writes. Stop on missing, stale or out-of-scope
   evidence, duplicate identities or changed membership.
3. Rehearse native archive and promotion in isolated scratch space. At the pinned
   base in the closure worktree, reconcile overlaps and run
   `openspec archive <id> --yes` for each verified member in dependency order.
   Verify each dated archive preserves the original files and modes. Keep the
   common base at HEAD through each
   [identity stamp](delivery-runtime.md#promoted-spec-identity) so newly created
   current specs are stamped from committed deltas. Check that a new
   capability's reviewed delta supplies its Purpose for native promotion.
   Verify the merged requirements and preserve unrelated current-spec content. Respect the
   project's spec byte caps, including the 45,000-byte limit for
   `release-train-supervision/spec.md` in this distribution. Record one
   independently pinned factual integration receipt per member from actual
   gate evidence. Reconcile a partial scratch result before preparing a candidate.
4. Verify the complete diff and history are strictly `openspec/**` and contain
   only approved spec promotions, canonical archive moves and receipt additions.
   Run `openspec validate --all --strict`,
   `npm run validate:openspec -- --require-issue`, `npm test`, `npm run build`
   and any other required closure gates on the exact committed closure SHA.
   Obtain fresh independent read-only Direct-CLI worktree review of the exact
   closure SHA and pinned base, covering every member's archive, receipt and
   promotion against integrated evidence. Use the qualified host, review
   authority and bounded record custody. The single-change `relocatedPlan`
   route does not establish batch review. A partial review, unavailable qualified
   worktree route, or changed base or head stops publication until verified.
5. Open one authorized protected batch PR with factual `Refs #<issue>` lines.
   Keep closing keywords out of its body and commits. Confirm live triggers
   and all exact-head checks, including protected `verify`, applicable Aikido
   and required reviews. The hosted fast path still uses the required aggregate
   check. Read back the protected default-branch merge, containing target and
   every member's promoted specs, archive and receipt before any issue write.
   Under the closure grant, explicitly run `gh issue close` for each verified
   issue and read back its closed disposition. Keep acceptance pending on
   incomplete or ambiguous evidence and reconcile the same batch before retry.
   Verify retirement eligibility and settle any separately authorized cleanup
   before the Supervisor records the wave recap.

## Protected finish checkpoints

The orchestrator holds the explicit named finish grant, serializes operations
for the change, reads authoritative sources, and performs authorized actions.
The helpers evaluate local Git objects and retained evidence. Use
[integration](integration.md) for the protected route, receipt and fresh review
procedure. Keep the exact implementation review and gate binding from
[finish readiness](delivery-runtime.md#handover-and-finish-readiness).
If authorized native promotion creates a current spec, apply the
[promoted spec identity safeguard](delivery-runtime.md#promoted-spec-identity)
before running metadata validation.

```sh
node <delivery-runtime> finish --input <finish-request.json> --json
node <next-runtime> inspect --input <finish-request.json> --json
node <next-runtime> continue --input <resume-request.json> --json
node <delivery-runtime> sync-skills --input <sync-request.json> --json
```

### Retained records

Pass `repo`, the full `change`, its reviewed implementation `head`, and
`finishCheckpoint` and `finishRemote` file references. A reference is
`{file, sha256}` over complete file bytes. Keep canonical absolute paths,
owner-private evidence outside the checkouts, and append-only revisions of
observations. Read back each new record before using it. Preserve prior records
and the original absolute deadline across handoffs and replies.

The v1 `protected-finish-checkpoint` has `records`, `identity`, `grant` and
`anchor` references, `observedAt`, `deadline`, `keepWorktree`, and `prs`
with `implementation` and `closure` URLs or null. Once a PR exists retain its
URL, and for closure retain `closureHead` as well. The identity includes
`repo`, GitHub `repository` (owner/name), target branch `target`, original
verified `targetRevision`, full
`change`, `candidate`, `branch`, `workspace`, `mode`, `plan`,
`planDigest`, `policyRevision` and verified `issue` URL or null.
Each verified observation has `verified: true` and an evidence `reference`.
Bound observations also repeat the exact `identity` and `grantReference`.
Use UTC timestamps with milliseconds.

- The sealed `protected-finish` grant repeats the identity. It carries a
  reference, `startedAt`, `deadline` (at most one hour after start),
  `keepWorktree`, the exact required `integratedGates` and `closureGates`
  argv lists, and `uiDeclaration` (null or the approved UI contract).
- The bound `finish-readiness-readback` anchor records `ready: true`,
  original `keepWorktree`, the implementation `implementationReview`
  observation with its session, exact disposable `implementationGate` file
  and `implementationGateSha256`, the accepted gate wrapper digest. For first publication include the original delivery
  evaluation inputs for live exact candidate finish-readiness verification.
- For Task-Guided PR fixes, copy `gateAuthority` from accepted finish
  readiness into the separately sealed anchor. Readiness verifies the
  ordered argv from the frozen group against the ancestor, final head and
  acceptance child where applicable. The authority binds the approved argv to the accepted ancestor
  wrapper, workspace, plan, policy parent and target. The integrated grant
  and gate run must use those same ordered gates.
- A contextual `continue` passes a sealed `finishReply`, a bound
  `finish-reply` with `reply: "continue"`, `checkpointSha256`,
  `pullRequest` for the retained active PR, and `observedAt`. Read back the
  same PR after the reply. Use a new bounded grant if the original watch
  expired. Preserve the same reviewed head, PR identity and prior restrictions.
  A changed candidate goes through fresh applicable gates, review and authority.

### Protected chapters

1. At each decision read repository, target, branch and PR inventory, using
   complete pagination. Refresh decision observations within one minute.
   In `finishRemote` record a fresh bound observation and
   a bound `implementation` or `closure` entry with `complete`, `target`,
   `observedAt`, `url`, `head` and `state`. A verified `ABSENT` entry
   has `url: null` and identifies the exact head intended for publication.
   Resolve unknown push/PR outcomes before continuing. A publication preview
   also requires a bound `beforePublication` observation with exact candidate
   `head`, `target`, actual `targetRevision`, `observedAt`, `complete`,
   `routeVerified`, and `specsReconciled`, plus `triggers` in the existing
   [trigger decision format](external-verification.md),
   with the push grant bound to this repository and `finishReference`.
   Before sending a write, acquire only the reservations for its actual
   external triggers and record consumption. Preserve all prior attempts.
2. For an `OPEN` PR, supply `mergeability` and `protectionReadback`. Read
   official branch protection and applicable rulesets on every decision. Derive
   stable required check IDs including required app/source identities. The
   `protection` observation includes `target`, `routeVerified`,
   `branchProtection` and `rulesets`. Each source includes `complete`
   and a `required` ID list. Record a complete `checks` observation with
   `entries` of `{id, head, state}`, and a complete `review` observation
   covering reviews and human requirements. Bind each observation to
   `pullRequest`, exact `head`, `observedAt` and its evidence reference.
   Review states are passed, pending, human-required or failed. Mergeability
   is ready, pending or blocked. Check states are passed, pending, failed
   or stalled. Missing required checks remain pending. A pending optional
   check neither delays a ready merge nor counts toward protection. A stalled
   optional check needs a fresh `optionalDisposition` for the exact sorted
   IDs with `decision: "proceed-without"`, or separate retry authority.
   If `watch` is returned, retain the observation, wait until `pollAt`,
   and read all authoritative inputs again. Pause for a failed required check,
   unknown protection/mergeability, changed head, deadline or human action.
   For a declared preview, retain its `reserve-external` run-once result as
   `preview.reservation` and keep its reservation file in the change records.
   Surface the preview URL and retain distinct exact-candidate review
   before merge. A failed deployment is a pause. Local try-out uses loopback.
3. After protected merge record `MERGED`, `mergeCommit`, `mergedAt`, the
   exact `requiredCheckIds`, and `assertion` for the packaged
   `assert-closeout` PR, check, run and thread assertions. Keep their
   original evidence. The bound `integrated` observation identifies actual
   `mergeCommit`, containing `head` and exact disposable `gate` reference.
   For Task-Guided PR fixes, include `checkpointSha256` in the top-level
   post-merge readback, using the exact checkpoint against which it was
   verified. Independently retain the exact checkpoint and readback
   `{file, sha256}` references in orchestrator custody for later archive
   replay. Those external pins bind the readiness authority and the exact
   path and hash of the successful gate capture at the receipt's `verified`
   SHA. Receipt bytes, gate tables and matching capture hashes can be
   produced by the evidence author and cannot establish that custody.
   Reuse a completed chapter only on verified readback. An unverified merge
   outcome remains pending.
4. After integrated gates pass, prepare the receipt and record-only archive.
   The bound `closureCandidate` identifies the `integrated` verification SHA,
   For plans with explicit proof selection, put the finish observation's
   `reviewProof` in the receipt and retain its report reference and session
   in the receipt's review record. The finish anchor carries the same proof
   and the implementation handover or lineage handover. A task-only child
   keeps its reviewed parent SHA and separate final-head gates. A targeted
   PR-fix receipt carries the schema 2 proof from the finish observation,
   including the acceptance child, checked task IDs and three gate references.
   The archive
   review has a distinct finish-bound handover and proof in its readback.
   It follows the receipt commit, which fixes the archive review's exact SHA.

   Record the closure `head`, exact `archive` path, `receipt` file reference, `receiptPath`
   in the archive, committed
   `receiptSha256`, and
   `gate` reference once complete. Use the
   [receipt guard](guard.md) and full archive `npm test` plus declared
   gates through the packaged exact-SHA disposable gate procedure. Retain
   the distinct bound `closureReview` of kind `independent-closure-review`
   with `head`, `gateSha256` (file-byte hash), `session`, `observedAt`,
   `verdict: "pass"`, `factual: true` and satisfied findings before publishing.
   Apply the same protected check, review and exact readback procedure to the
   closure PR. The containing revision must preserve the exact archived tree
   movement and receipt evidence. If an issue applies, its bound readback
   names `url`, OPEN or CLOSED `state`, and `acceptance` of
   `{archive, closureMerge, receiptSha256}`. Only close an open issue when
   this acceptance is verified and the finish grant covers it.
5. Supply bound, complete `worktrees` with `entries` from creation or handoff
   records and a verified `writers` observation with `idle` canonical paths.
   Each entry carries its evidence reference, exact repository/change,
   canonical `workspace` and Git `commonDirectory`, `head`, `role` of
   implementation, closure or verification, and attached full branch `ref`
   or null for detached verification. Recheck eligibility immediately before
   removing each worktree without force. Confirm path and registration absence
   and retained branch head after each removal. Keep original ownership records
   so removed entries remain visible on resume. Preserve primary and unrelated
   checkouts, ambivalent ownership, active writers, locked or dirty entries,
   ignored content and submodules. Archive/issue acceptance survives a partial
   cleanup. Carry `keep the worktree` in the retained grant. If added later,
   retain a bound sealed `keepDecision` of kind `keep-worktree` with
   `observedAt` and set `keepWorktree: true` on the new checkpoint.
   Avoid reopening
   completed PRs, replaying merges or creating a replacement checkout.

### Post-release sync

A verified `release` names the same `identity` and `acceptance`, publication
state (`published` or `deployment-inapplicable`), immutable `source`
with `revision` and `route`, and exact `packages`. For native copies record
`reviewed: true`, route `reviewed-native-copy`, and `nativeUpdatePackages`
matching the full package scope the established installer will touch. Verify
that scope with its dry run in the selected Codex context. For Hermes use
`scanner-managed` after publication. Propose `skillSync` with `client`,
selected `profile`, source and exact package scope. Use the Hermes profile
name or the absolute Codex user-home path selected by the installer
`--user-home` option. Each package entry
includes `name`, complete inventory SHA-256, top-level `version` and
`metadataVersion` for applicable upstream metadata (null if absent).

The separate sealed `authority` is an operator observation of kind
`post-release-skill-sync`, with exact `identity`, `acceptance` and
`selection` (client, profile, immutable source and packages). Carry out an
approved update from an operator-controlled context outside the project
session. Use normal Hermes hub discovery and scanning, or the distribution's
reviewed native Codex update from the named source with collision preflight
and backups. Keep backups outside discovery. Use a commit-pinned source for
upstream packages and keep its native provenance. Retain a sealed
`observation` with exact `selection`, `authorityReference`,
`collisionFree`, `backupOutsideDiscovery`, scanner verdict or native
provenance, `installedPackages` inventory and `freshSession` readback.
Preserve installed packages on blocked scanner or collisions. Use isolated
scratch homes and profiles for tests.

For a verified adopting parent, apply the [low-touch guard](delivery-policy.md#integrated-low-touch-delivery)
to the actual finish head and its retained checkpoint. Replay the parent
review and verify the independent child gate for the exact task-completion
exception. Recheck the applicable harness and current complete per-event
trigger inventories before activation. Keep the trigger matches in finish
evidence. Use the [record-only closure body](integration.md#record-only-closure-and-stop-boundary)
and explicitly close the issue only after verified acceptance readback.

### Named finish-trigger grant

Attach the sealed `triggerGrant` to the protected-finish checkpoint when
explicitly granted. The record uses `schemaVersion: 1`,
`kind: "protected-finish-trigger-grant"`, `verified: true`, a distinct
`reference`, the original `finishReference` and exact finish `identity`.
Its `startedAt` and `deadline` fit within the protected finish. Set
`maxDeepReviewCredits` to a finite integer, `deepReview` to the selected
chapter scopes, `maxZeroCostCiRetries` to 0 or 1, and `retry` to its one
selected scope or null. Each scope contains `chapter`, `id`, `target`,
`configurationSha256`, `exposure` and `costUsd`. Retain the exact same
sealed grant and owner-private records directory across both chapters. The
closure trigger binds to the closure head established by its archived receipt,
gates and independent review.

Read the entire event inventory immediately before each action and retain the
original provider and platform observations. A bundled `pull_request` entry
needs a matching installation and an independently sourced `providerProof`
from installation and billing evidence (`source:
"provider-installation-and-billing"`, `provider: "aikido"`, `product:
"deep-review"`, `unit: "credits"`, positive integer `credits`). Its scope
repeats the selected fields plus `repository`, `candidate`, `event` and
`kind`. Take the proof's reference and observation time from that evidence.
Each paid trigger needs a distinct `providerProof.reference`. A reference
can appear only once in a selection and across all reservations in the finish
journal, including both PR chapters and after settlement or resume.
Every other trigger must pass existing standing or separately reserved
external authority. An unknown cost, exposure, configuration or kind blocks
the bundled event inventory.

The retry path uses the exact failed check's `runId` and `attempt` from
protected check readback and a complete `retry` event inventory. Require
a matching provider proof from workflow and billing evidence (`source:
"provider-workflow-and-billing"`, `provider: "github-actions"`, `product:
"repository-ci"`). Supply `retryEvidence.failure` and `retryEvidence.push`
from separate official runs. Both bind the check ID, workflow, configuration,
and equivalent execution digest to the identical candidate SHA. The failure
must match the PR run's first attempt and prove a lost or unprovisioned runner
or a GitHub Actions service interruption, with a verified absence of test
failure. The push run must independently pass. A fresh observation of the
same run's next attempt plus ordinary exact-head protection and gate readback
is required for progression.

A read-only `finish` assessment returns `FINISH_TRIGGER_RESERVATION_REQUIRED`
and a `finishTriggerSelection` bound to the current sealed readback. With the
retained grant, the orchestrator invokes `reserve-finish-trigger` using that
selection and the same inputs. Only a successful result with a durable
`finishTriggerReservation` admits one activation at the selected head. If an
inventory or scope changes before activation, stop. After an attempt, invoke
`settle-finish-trigger` with a sealed `finishTriggerOutcome`. The verified
outcome names `kind: "finish-trigger-outcome"`, the grant reference and
reservation SHA, the reservation's chapter, operation, head and readback SHA
in `scope`, a provider outcome reference, and the observed time. Record
`consumed` for a confirmed activation and `uncertain` when the outcome
cannot be established. Both charge the reservation. A pending or uncertain
outcome blocks progression and supplies no replay authority.

## Single-change archive

After integrated verification and under a separate closure grant, run
`node "$delivery_cli" archive-change --input ARCHIVE_INPUT` in the clean
closure checkout. The JSON input carries the canonical `repo` path, full
`change` name and full `base` SHA (the current committed HEAD). Include the
ancestor `promotionBase` to verify requirement preimages for removals,
modifications and renames. Keep the factual receipt committed before relocation.

The helper verifies OpenSpec resolves to the local checkout. It selects
`--skip-specs` when every committed delta is already reflected in current
specs. Pending deltas must apply cleanly to the expected preimages. Reconcile
partial promotion or contradictory requirements before retrying. Native promotion
is followed by identity stamping for new current specs only. The helper runs
`openspec validate --all --strict` and
`npm run validate:openspec -- --require-issue` before and after archive.
Preserve partial output if a command fails. A successful result identifies the
archive, the skip decision and the stamped paths. Verify relocation and required
closure evidence before staging or publishing any result.
