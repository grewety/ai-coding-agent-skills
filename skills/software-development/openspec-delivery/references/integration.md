# Protected integration and terminal evidence

## External store closeout

These steps cover omitted or explicit `operator` mode. For an external
maintainer, use [foreign contributions](#foreign-contributions) instead.

Keep `--openspec-store STORE --store-plan SHA --store-target SHA_OR_REF` and the approved product and
store pins from [workspace setup](workspace.md#external-git-store). These
offline checks require separate protected integration authority and live
readback by the Driver. They do not authenticate the reviewer or remote.

1. Supply the evaluation JSON plus canonical `issue`, `integrationReference`,
   schema-1 `review`, `integrated` merge commit, `verified` commit, product
   `target` equal to verified HEAD and successful `gates`. Both review and
   integrated gate rows carry approved argv, command, commit, evidence and
   exit code. The reviewed, integrated and verified trees must match.
2. With archive authority, `archive-change` runs native promotion, relocation,
   strict and metadata gates in STORE at the checkbox child. The store must
   provide its metadata verification command. Commit the relocation and
   promoted specs together, then supply that direct child's `storeArchiveSha`.
3. Run `delivery-cli.mjs finish --input INPUT` with all three selectors. Retain
   the returned receipt bytes after serializing once. The receipt binds
   code parent and head, store ID, parent, plan,
   archive and digest. Commit only those bytes at the returned `receiptPath`
   in the next store commit. Keep local paths out of review and gate evidence.
   A receipt cannot include its own commit SHA.
4. Replay `finish` with absolute retained `receipt` and relative `receipt-path`
   or use guard `receipt` with `--store-archive SHA --code-head CODE_HEAD`,
   both planning pins, `--expect-plan DIGEST`, issue, target and both receipt
   paths. Stop on a dirty checkout, missing commit, altered promotion,
   nonidentical relocation or receipt drift. Retain both checkouts on failure.
   For direct `verifyArchive` replay in clean clones, supply the evaluation
   pins, `issue`, `verified`, product `target` (defaults to `verified`), integrated
   `storeTarget`, `storeArchiveSha`, `archive`, `receiptSha256`, `receiptFile`
   and `committedReceiptPath`. Check out the receipt child in the store.

This procedure is operator-controlled; the package supplies no GitHub writer,
merge queue, distributed fencing or default mutation authority.
Candidate headroom uses the shared `scripts/limits.json` policy: package
warnings begin at 46 files with a 150-file maximum; script warnings begin at
50,000 bytes with a 120,000-byte maximum and scripts over 900 physical lines
are advisory; current and projected specs warn at 45,000 UTF-8 bytes and fail
above 100,000. Archive validates before reporting warnings and does not write
an oversized metadata repair.
Use [integration.md#lossless-evidence-retention](integration.md#lossless-evidence-retention) for byte-preserving named-gate
output, factual readback provenance, and limits on historical claims.
Use the [protected finish checkpoint](integration.md#protected-finish-checkpoints) for the ordered
decision, bounded wait, and same-head resume under the retained finish grant.

## Before any publication

1. Confirm the real issue and change name when the operator asked to publish a
   documentation or review record. Use `references/operator-workflow.md#documentation-issue` for a new issue.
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
   [promoted spec identity guard](guard.md#promoted-spec-identity)
   before metadata validation and the implementation commit. The pre-promotion
   HEAD supplies the committed delta inventory.
   For single-change finish, use [finish readiness](guard.md#handover-and-finish-readiness)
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
   [external verification](operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance). Publish only the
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
the authoritative remote. Operator mode requires candidate reachability.
Only [foreign contributions](#foreign-contributions) use the explicit
squash or rebase landing checks. Keep the candidate's evidence immutable.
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
   [identity stamp](guard.md#promoted-spec-identity) so newly created
   current specs are stamped from committed deltas. Check that a new
   capability's reviewed delta supplies its Purpose for native promotion.
   Verify the merged requirements and preserve unrelated current-spec content. Respect the
   project's spec byte caps, including a warning from 45,000 bytes and failure
   above 100,000 bytes for `release-train-supervision/spec.md` in this
   distribution. Record one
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
[finish readiness](guard.md#handover-and-finish-readiness).
If authorized native promotion creates a current spec, apply the
[promoted spec identity safeguard](guard.md#promoted-spec-identity)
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
   [trigger decision format](operator-workflow.md#discovery-external-verification-and-optional-ui-acceptance),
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

## Lossless evidence retention

### Scope and authority

Preserve evidence from authorized commands, API readbacks and independent review.
The representation library is not a command runner, scheduler, GitHub
client, polling loop, approval service, or publication authority.
The evidence CLI captures named authorized local gates in a disposable checkout
pinned to the exact candidate. Use the recorded command, revision, scope,
environment policy, stdout, stderr and exit status under the repository's
confidentiality policy. Collect remote readbacks through their separately
authorized surface before using the offline assertions.

Do not infer a historical fact from current prose or a fresh query. A fresh
corroboration is current evidence; it must say so and cannot establish earlier
thread absence, check conclusions, or review state by itself. An operator report
that checks finished allows one read of the same head and conclusions; it never
permits unattended polling, merge, or a changed head.

### Original bytes and representations

Keep an original-byte copy when repository policy safely permits it. When raw text
would be unsafe or rejected by repository whitespace rules, use the versioned
representation made by `scripts/evidence-retention.mjs`.

A representation has:

- `schemaVersion: 1` and `kind: "lossless-evidence-representation"`;
- `encoding` of `utf8` only when UTF-8 re-encoding returns exactly the original
  bytes, otherwise `base64`;
- `content`, the stored textual artifact;
- `storedArtifactSha256`, the SHA-256 of UTF-8 bytes of that stored content;
- `decodedOriginalSha256`, the SHA-256 of the decoded original bytes;
- `wrapperSha256`, the SHA-256 of the canonical immutable wrapper payload;
- provenance: source, command argv, environment scope, numeric exit status,
  UTC source-capture time in `observedAt`, revision, scope, pagination state, and
  verified readback type (`original-response`, `lossless-representation`,
  `redacted-transformed`, `historical-extract`, `fresh-corroboration`, or
  `merge-snapshot`). A `historical-extract` also has a distinct strict-UTC
  `extractedAt`; and
- fixed labels: that same readback type, completeness of `complete`, `partial`,
  or `not-applicable`, and confidentiality of `publishable`, `restricted`, or
  `redacted`.

The verifier compares all declared SHA-256 values and returns the exact decoded bytes. It
does not trim trailing whitespace, rewrite CRLF, normalize Unicode, execute a
command, contact an API, or write a file. Empty, CRLF-only, and whitespace-only
content are valid evidence bytes. Invalid UTF-8 is base64 represented; an invalid
wrapper, unsupported encoding, malformed base64, changed provenance/label/encoding/
content, or hash mismatch fails closed. `wrapperSha256` covers the canonical payload
other than itself, avoiding a recursive self-hash. Canonical JSON recursively
sorts object keys; unknown wrapper fields are rejected. Provenance/label coherence
is rechecked after deserialization: the readback type and completeness label must
agree with verified provenance. A
redacted-transformed representation must have a `redacted` confidentiality label,
and a redacted label must use `redacted-transformed` provenance. An original byte
copy is not a wrapper. A redacted or transformed artifact must never be described
as an original-byte copy.

### Provenance, completeness, and confidentiality

Name the real capture source, command argv, environment scope, numeric exit status,
observation time, revision, scope, and pagination/completeness state. Observation,
merge, and completion times are strict UTC instants: a valid calendar date and
clock time ending in `Z`, with either no fractional seconds or exactly three
fractional digits. A partial response cannot prove all threads were absent. A merge
response proves merge state only; it cannot replace retained check or review-thread
data.

For a claim that checks passed on a PR head, retain decoded JSON with a string
`head` equal to the expected head and a `checks` array. Each check must provide a
unique string `id`, a string `conclusion`, and a strict-UTC `completedAt`. Every
caller-supplied applicable check identity must occur exactly once, have conclusion
`success`, and have a completion instant before the merge instant. For an
`original-response`, `observedAt` is the source-capture time and must precede
merge. For a `historical-extract`, `observedAt` remains that original
source-capture time; `extractedAt` may be later and never substitutes for it. A
historical claim requires original captured output or a labeled historical extract
from it. If the original is unavailable, retain the gap and narrow or block the
claim rather than reconstructing a response from a narrative.

`assessClaimSupport` is a pure helper for this factual limit: it verifies and
decodes the retained representation, then compares its structured payload with a
caller-supplied expected head and applicable check identities. Caller-supplied
completion times, conclusions, or opaque bytes cannot establish a claim. Missing or contrary evidence blocks
before any narrowing. A supported claim
requires complete original-response or historical-extract evidence with a
successful exit status, publishable non-redacted labels, a strict UTC merge instant,
the applicable source-capture rule, and every applicable decoded check successful
and completed before merge. A partial `original-response` can only return
`narrowed` after that same decoded-payload, head, applicable-check, completion, and
pre-merge source-capture validation; it never becomes `supported`. A complete
`fresh-corroboration` or `merge-snapshot` can return `narrowed` only after the
decoded-payload, head, applicable-check, and completion validation. Partial
fresh-corroboration and merge-snapshot evidence blocks. It neither fetches nor
proves facts that were not retained.

Secrets and confidential material remain subject to repository policy. Stop
publication or retain an authorized transformation with its limitation. Neither a
hash nor base64 makes sensitive material publishable.

### Failures, reviews, and successors

Retain a named gate failure with its actual exit status and unmodified output. Keep
rejected review output byte-identical and bound to its original candidate. A later
successful candidate, disposition, or closeout record supplements those facts; it
does not rewrite the failure into a pass.

Every changed candidate receives its applicable real gates and an independent
review at that candidate's exact SHA. A factual closure review is a fresh reviewer
role after local closure gates and before authorized publication. It verifies
retained hashes, representation round trips, archive identity, and claim
completeness without relabeling candidate gates as closure gates or reusing the
implementation-review session.

### Routing

Use [guard.md](guard.md) for immutable plan/candidate/review/receipt identity. For an explicitly selected Direct-CLI level, retain the finish checkpoint and readback so archive replay can verify the receipt's `reviewProof` against the sealed handover and recover the separate closure proof. Use the receipt guard's `--policy-target` to name the original exact integrated target when replaying an explicitly governed receipt.
Use [integration.md](integration.md) for protected publication, actual named-gate
retention, and target readbacks. Use [operator-workflow.md#recovery](operator-workflow.md#recovery) when evidence is
missing, a gate fails, or a review is rejected. Use [operator-workflow.md#continuation-from-repository-truth](operator-workflow.md#continuation-from-repository-truth)
to select the next authorized delivery boundary. Those references retain their
existing authority rules; this file does not widen them.

### Runnable capture and offline assertions

The separate `scripts/evidence-cli.mjs` command consumes one request JSON.
The lossless representation library remains the verifier for the captured
content. Paths are absolute and canonical. Approve execution and bind the
checkout before using a capture command. Command output is retained in a fresh
restricted file outside the checkout; the CLI emits its reference and hashes.

```sh
node <evidence-cli> capture --input <capture.json>
node <evidence-cli> gate-capture --input <gate-run.json>
node <evidence-cli> seal --input <seal.json>
node <evidence-cli> verify --input <verify.json>
node <evidence-cli> assert-closeout --input <readbacks.json>
```

- `capture` takes `argv`, `cwd`, `timeoutMs`, `scope`, `environmentScope`,
  `output` and optional exact `revision`; use `detached: true` for a named
  detached checkout. Store the exact argument array, observation UTC time,
  exit status and sealed stdout and stderr. Timeouts and overflow retain
  partial bytes and an interruption. An actual failed exit cannot pass a gate.
- `gate-capture` takes `implementation`, separate detached `checkout`,
  `change`, `base`, `plan`, `head`, applicable `mode`, `target`,
  `planDigest`, and fresh `output`. Supply `bootstrap` and `gates` as
  command arrays of `{argv, timeoutMs}` objects, and `generated` as explicit
  checkout-relative ignored output paths. It verifies an initially clean,
  exact checkout, retains captured streams and checks the workspace
  after each command. Retain the raw file hash and inner gate wrapper hash
  independently. Commands and local dependencies are trusted under the
  existing grant. Pass only the full gate set required by the approved plan.
- `seal` takes an `original` file, `provenance`, `labels`, and fresh
  `output`. `verify` takes the independently retained `{file, sha256}`
  reference and, for a disposable gate run, `expected` with `head`, `tree`,
  `implementation` and any required gate argv arrays. Include the expected
  change, mode, plan and plan digest when asserting a local result. A file pin complements
  the wrapper seal. A successful representation read does not upgrade partial
  or failed evidence into acceptance.

For `assert-closeout`, supply `pullRequest`, `expectedHead`,
`applicableCheckIds`, `observedNotBefore` and the `readbacks` map of
independently retained `{file, sha256}` references. Use complete successful
source readbacks for the same PR scope, revision and requested observation
window. The decoded JSON for each key carries matching `pullRequest` and
`head`, plus these observed fields:

| Key | Provenance source | Decoded readback fields |
| --- | --- | --- |
| `pr` | `github-pull-request` | `state` is `OPEN` or `MERGED`, with matching `mergedAt` (null when open) and `mergeCommit` when merged. |
| `checks` | `github-applicable-checks` | The applicable `checks` array with IDs, conclusions and completion instants. |
| `checkRuns` | `github-check-runs` | The `checks` array with each run also bound to its exact `head`. |
| `threads` | `github-review-threads` | All `threads` with stable `id` and resolved state. |
| `closure` | `github-closure-readback` | `integrated`, `verifiedRevision`, closed `issue` and `issueState`, `archive`, `receiptSha256`, and verified `recordOnly`. |

For a merged claim, supply the expected `mergedAt`. To claim closure supply
`closureExpected` with the separately observed `verifiedRevision`, canonical
`issue`, archive identity and receipt SHA-256. The checks reuse the historical
claim eligibility above and emit supported assertions with source wrapper
references, any remaining predicates, or the precise refused assertion.
Capture actual command output and preserve provenance when extracting fields;
keep incomplete, restricted and incompatible historical observations explicit.
This command performs no collection, polling, repair, publication or remote write.


### Direct-edit custody

A receipt may select `directEditCustody` with `{schemaVersion: 1, kind: "direct-edit", custodySha256, integratedGateSha256}` only under an independently retained explicit direct-edit authority. Supply the independently pinned `directEditCustody: {file, sha256}` to the receipt or archive verifier. The retained record has `schemaVersion: 1`, `kind: "direct-edit-custody"`, an owner-private `records` directory, exact `identity`, and separately pinned `authority`, `implementationGate` and `integratedGate` references. It also contains the independently sealed candidate `handover`, matching `implementationReview`, `hostConfigurationSha256`, and complete `mergeReadbacks`.

The authority record is `kind: "direct-edit-authority"`, with `authorized: true`, a stable `reference`, the exact identity, `orchestrator`, candidate integration and verified SHAs, PR URL, reviewer verifier and host configuration hashes, and approved `closureGates`; Task-Guided authority also pins `approvedGates`. Replay verifies the approved gates at the candidate and integrated revision, the exact merged PR readbacks, and a fresh zero-waiver review with the retained request, report and status hashes. It checks Git ancestry and never synthesizes a protected-finish checkpoint. A direct-edit record cannot be mixed with protected-finish checkpoint evidence. It may bind a verified checkbox-only task-completion child and independently reviewed PR-fix lineage, with exact parent, child, final gate and review proofs retained.

For archive replay, supply a separate pinned `directClosure` record of `kind: "direct-edit-closure"`. It names the exact integrated revision, closure candidate and merge, PR readbacks, receipt SHA-256, gate bundle and independent factual reviewer handover. The closure review acceptance includes `factual-closure:<receipt-sha256>`; its session and report must differ from the implementation review. These retained files and hashes are evidence inputs, not permission to publish, integrate or close an issue.

When a candidate modifies delivery or reviewer tooling, run its scripts from a separate standalone detached clone at the exact committed candidate SHA. Verify the clone's Git identity, HEAD and clean state before and after use, and keep review inputs and outputs outside both worktrees. Local snapshot creation does not authorize installation or a remote action. Updating a shared installed profile remains separately authorized after merge.

For independently authorized direct-edit closeout, `node "$evidence_cli" direct-edit-seal --input INPUT` packages a `kind` of `authority`, `custody`, `receipt`, or `closure` into a fresh direct child of owner-private `records`. Every input supplies `request` (the exact repository, change, base, head, plan, target, mode and `expect-plan`), `workspace`, `records` and `output`. For `authority`, supply the independently authenticated `{file, sha256}` `authoritySource`; this command does not grant its authority. For `custody`, supply `payload` with the retained identity, authority, exact implementation and integrated gate references, review handover, merge readbacks and host hash, plus optional `taskCompletion`, `prFixLineage` and `ancestorGate`; `verification` supplies the issue, PR URL, integrated and verified SHAs. For `receipt`, supply those verification fields together with the custody reference, target, policy target, limit and any PR-fix reference. The command derives receipt gate rows and review identity from retained captures and verifies them before publication. For `closure`, supply the exact closure identity, gate, factual review handover, merge readbacks and receipt hash in `payload`, and the custody reference, archive head and receipt hash in `verification`. Closure replay checks the factual-review acceptance against that hash.

The sealer writes a private staged record, replays the applicable proof, and links a successful result to the fresh output without overwriting existing evidence. Failed staged records remain for inspection. A verified seal establishes the supplied evidence relationships; it neither authenticates the operator nor authorizes publication, integration, issue closure or profile changes. `evidence-cli.mjs direct-edit-readiness` or `delivery-cli.mjs finish-readiness` with the same request nested under `directEdit` separately checks local parent-review and exact child-gate evidence before the separately authorized finish phase. Supply the independently pinned `hostConfigurationSha256`; the reviewer binds the normalized planning digest, while its acceptance also binds the Goal Contract digest.

### Records and scratch retention

`delivery-cli.mjs records-paths --repo REPO --project PROJECT --change CHANGE`
reports standalone config, per-change verification state and cache paths. Use
`--config-root`, `--records-root`, `--cache-root` and `--host-config` for
explicit pins. The corresponding `OPENSPEC_DELIVERY_*` environment overrides
precede XDG and OS defaults. The default `host.json` lives in config. Explicit
legacy host pins remain readable with a warning.

`gate-capture.mjs --input INPUT` takes the disposable gate-run request. Omit
`checkout` to build a standalone detached snapshot in cache, and omit
`output` to seal a uniquely named record in `changes/CHANGE/gates` under state. Cache uses
`worktrees` for snapshots and `trash/obsolete-CHANGE-*` for quarantined
scratch, including failed snapshots with sealed records. Use exact retained
roots for subsequent finish. Finish checks archive, receipt, issue and writer
settlement before retiring eligible cache
workspaces. The same-filesystem move preserves untracked contents.

`delivery-cli.mjs prune --repo REPO --target refs/remotes/origin/main --dry-run`
reports protected and expired entries. Use `--ttl-days` to override the
seven-day default. An eligible entry needs an inactive Git identity and the
integrated archive receipt in the selected tracking ref. Prune leaves legacy
locations and standalone config in place.

## Foreign contributions

For a fork with external maintainers use the delivery CLI with
`--integration-mode external-upstream --openspec-store STORE --store-target REF --input INPUT`
on every command. Add `--store-plan SHA` after the plan commit. Omission selects
operator. Only use the following procedure with two distinct clean Git roots.
The helper makes no GitHub calls. The authorized writer checks the remote,
approvals and evidence provenance independently. A matching hash proves byte
identity, never who made an observation.

### Inputs and trusted readbacks

Supply JSON with repo, change, storeParentSha, forkRepository and
upstreamRepository (distinct owner/repo strings), upstreamBranch, issue and
codeParentSha. At proposal and freeze use the observed upstream tip. The
proposal header has exactly metadata_version 1, artifact proposal, change
and github_issue as literal single-line YAML fields. Only here may both issue
fields be explicit null. Otherwise use the same canonical HTTPS GitHub issue
URL. Keep the approved planDigest and originalCodeParentSha. Pass them on
every subsequent invocation with the current codeParentSha and codeHeadSha.
Never substitute the new base for the original digest input.

Use an absolute private evidenceDirectory outside both checkouts. A reference
is `{"sha256":"HEX","bytes":123}` with the actual byte count and lowercase
SHA-256 of the entire file. Store files under the digest with no extension.
For portable records use UTF-8 stableJson from evidence-retention.mjs followed
by one LF. No machine paths or duplicate fields. Limit each file to 1 MiB.
Keep native gate bundles byte-for-byte in private storage under the same
digest convention. They contain private capture locations. Do not copy their
contents into the portable checkpoint, receipt, wiki or PR. Preserve both
histories including old submitted heads, all referenced files and separate
trusted pins for offline replay.

The writer supplies contributionAuthority as a reference to a separately
verified record containing exactly change, planDigest, forkRepository,
upstreamPrUrl, latest, observation, gateRun, handoff, mergeEvidence and
integratedRun. Set unused references to null. Use the independently retained
latest submission reference, initially null. Serialize writers and recheck
that pin before advancing it. Never take authority from an untrusted PR or a
candidate's self-reported digest. Check observation freshness and complete
required checks at capture time. Run or replay the external verifier and
retain its original output before pinning the accepted review as
`contributionAuthority.handoff`. Pin the PR readback separately as
`contributionAuthority.observation`. At submission the helper matches both
references to those pins and checks each file's digest and byte count.
Replay follows those references from the trusted latest checkpoint. It checks
the declared reviewer and implementer families differ and each submission has
a unique session. It checks only the lowercase 64-hex format of `verifierSha256`.
It does not run the verifier, recompute its output hash or authenticate people.
No command grants publication,
review spend, Git writes or wiki authority.

### Submit and renew

The writer must independently retain a fresh PR readback at each handoff.
Offline checks require strictly increasing `observedAt` values across
submissions, all earlier than the merge observation. They do not measure age
against wall time or gate capture time. The observed `baseSha` must equal
`codeParentSha`. If upstream advances, rebase cleanly onto `upstream/<default>`.
Never merge `upstream/<default>` into the feature branch. Keep `base..head`
linear because `submittedPaths` checks every parent edge and rejects imported
out-of-scope paths.

Before the first handoff the base must also equal `originalCodeParentSha`.
If the tip moved since freeze, refreeze on the new base and obtain approval
before rerunning gates and full independent review. Without a prior checkpoint
use `contribute`. After a sealed submission, retain the original freeze and
use `renew-contribution` with the refreshed base, new head, gates and full review.

1. After approval, use `gate-capture` with gates in the approved order as
   objects with argv and timeoutMs. Require successful detached captures.
   Set gateRun to the original bundle reference. Supply gateEvidence as
   one row per command with argv, commit, tree, exitCode 0 and run equal
   to gateRun. The checker verifies the native bundle and captured outputs.
2. Require fresh full independent read-only worktree acceptance. Set
   reviewEvidence to base, head, tree, planDigest, verdict pass and handoff.
   The referenced accepted observation contains those first five fields,
   session, reviewerFamily, implementerFamily, verifierSha256, change, issue,
   kind worktree-review, full, readOnly and independent all true, and empty
   findings, waivers and coverageLimitations arrays. Use distinct families
   and never reuse a session.
3. Set upstreamPrUrl to the observed canonical
   `https://github.com/OWNER/REPO/pull/42` with the real positive PR number.
   Supply observation as a reference to upstreamPrUrl, baseBranch, baseSha,
   headSha, state OPEN, draft false, requiredChecks and observedAt (UTC ISO
   with milliseconds). Each check has name, headSha and status PASS, PENDING
   or ACTION_REQUIRED. A failed or uncertain check blocks handoff.
4. `contribute` returns checkpoint and submission. Persist canonical checkpoint
   bytes under that reference and advance latest atomically. Stop at
   contributed. Do not merge, archive or release dependencies.
5. For `renew-contribution` supply previous equal to latest and reason
   upstream-advance or feedback. Observe the refreshed upstream tip and
   new head on the same PR. Repeat every gate and the entire independent
   review. Preserve all earlier seals. Refreeze and obtain approval for
   changed plan content or upstream policy.

### Integrate and replay

After maintainer integration supply submission equal to latest,
integrationReference equal to upstreamPrUrl, integrationStrategy (merge,
squash or rebase), integrated and verified as full 40-hex IDs and target
equal to verified. Pin mergeEvidence to upstreamPrUrl, baseBranch, headSha,
state MERGED, integrationStrategy, integrationBase, integrated, verified and
observedAt. Use integrationBase immediately before the landing, including
the entire series for a rebase. Every landing path must match the submitted
delta with identical mode and postimage, including deletions. Unrelated drift
between the submitted base and integrationBase is fine. An extra maintainer
edit inside the landing fails. Verify containment of integrated in verified.

At the completed task child, run `gate-capture` again with those fields and
the product checked out at verified. Omit the head alias. Set integratedRun
in the trusted record to the new bundle reference and integratedGates to
the matching rows at verified. Use `archive-change` under separate authority,
commit the sibling-store archive and promoted specs and supply storeArchiveSha
and the containing storeTarget to `finish`. Store the returned schema-2
receipt alone in its direct child at receiptPath, serialized canonically as
above. Verify receiptSha256. Replay `finish` with the retained receipt file,
receiptSha256, relative receipt-path, trusted selectors and updated storeTarget.
The verifier checks both histories, linked submissions, gates and committed
bytes offline. Direct-edit schema 2 and operator evidence cannot substitute.

For change-guard add `--integration-mode external-upstream --foreign-input FILE`
to the existing external commands. The supplemental JSON accepts only
forkRepository, upstreamRepository, upstreamBranch, originalCodeParentSha,
issue and, for replay, upstreamPrUrl, integrationReference, contributionAuthority,
evidenceDirectory and receiptSha256. Use `--issue null` for an explicitly null
issue on review and receipt. Guard review checks the schema-1 review summary.
Only contribute and renew-contribution seal the complete submission.

## Advisory merge risk

Pass the same `mergeRiskInput` to the exported `finishReadiness` and
`protectedFinish` functions. Bind `head` to the full implementation candidate
SHA. Missing or mismatched bindings discard the observations as unknown.
The standard `finish-readiness` CLI route does not forward `mergeRiskInput`.
Use the exported `finishReadiness` function or read the summary from `finish` output.
Omit the option for legacy output. The protected checkpoint still controls
the candidate. External finish and trigger settlement retain their outputs.

```json
{
  "head": "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "changedPaths": ["src/widget.js"],
  "blastRadius": "localized",
  "verification": { "tests": true, "gates": true, "independentReview": true },
  "door": "two-way",
  "detection": { "tests": true, "staticChecks": true, "guardrails": true },
  "alignment": "verified"
}
```

Supply normalized repository-relative paths and observations from the
candidate diff, gate records, independent review, rollback plan, detection
controls and spec or Goal Contract comparison. Only literal true counts as
positive coverage. Guardrails may include observability. No working tree,
remote state or caller score supplies evidence implicitly.

| Dimension | Weight | Good (1) | Watch (2) | Risk (3) |
| --- | ---: | --- | --- | --- |
| Impact | 2 | localized ordinary files | sensitive paths or broad | both, large or unknown |
| Verification | 2 | all three checks | some | none or unknown |
| Rollback cost | 1.5 | two-way | coordinated or partial | one-way or unknown |
| Error detection | 1 | all three controls | some | none or unknown |
| Alignment | 1 | verified | partial or uncertain | drift or unknown |

The unrounded weighted average gives low below 1.5, medium from 1.5 to
below 2.25 and high from 2.25. Inspect `mergeRisk.dimensions` for scores
and reasons. Use `prSummary` (joined `mergeRisk.summaryLines`) for the PR.
Verify the underlying observations separately. Every tier is advisory and
leaves readiness predicates, evidence checks and finish grants unchanged.
