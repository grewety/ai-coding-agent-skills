# Integrated low-touch delivery

Read the root contract at the frozen plan's verified integrated parent.
Only a top-level `<!-- openspec-low-touch: {} -->` marker selects this policy.
Legacy plans and sealed reviews retain their original interpretation.
The marker can carry `mode`, `phases`, `maxReviews`, `maxAutoRecoveries`,
`budget`, `publicZeroCost` and `standingTriggers`. A schema-2 budget selects
`tokens` or `unlimited`. Token mode declares `maxInvocationTokens`,
`maxRunTokens` and `maxChangeTokens`. Both modes default to `maxRounds: 2`
and may set a cumulative `maxPackets`. An adopting parent uses one
durable change ledger for all reservations. Earlier plans can still read
the legacy `maxTotalUsd` and `maxPackets` fields. Legacy defaults are `auto-approved`, all of
`["planning","execution","finish"]`, 10 primary reviews, 3 automatic recoveries and USD 25 per change,
and an empty standing list. The file is authoritative only for a verified
integrated parent. A candidate marker confers no authority for its own change.
An explicit legacy `maxPackets` selects defaults of 12 reviews and
USD 30 unless narrower values are declared; the packet cap bounds reserved
invocations. `publicZeroCost: true` admits a zero-cost existing public PR diff
or source exposure only with a fresh, verified public visibility observation
for the exact repository and the complete event inventory. Unknown cost,
private repositories, previews and tunnels still need their own authority.

## Planning and approved identity

Run native status and apply instructions in the actual change worktree.
Retain their JSON as `status` and `instructions` in the sealed validation
record, together with the complete planning `inputs` and `modes`.
Match every completed native artifact and all apply context files against
the bounded draft inventory. Retain the raw inventory for independent
approach review, including the file modes for adopting drafts. Recheck it
before committing and when emitting the approval card. The schema may
produce safe regular inputs at any supported relative path under its
change root. Exclude its root `evidence/` and hidden paths other than the
root `.openspec.yaml`. Excluded files never enter the provider export.
Commit only the admitted plan paths. The guard rejects aliases, symlinks,
submodules, non-regular inputs and incomplete scan or budget evidence.

The command `planning-worktree` takes `--parent` and `--target` together for
adopting drafts. Committed `planning` takes the exact `--plan` and verified
integrated `--target` together. Without these observations the standalone
inventory commands keep the legacy interpretation. The normalized Task-Guided
digest hashes included paths, modes and bytes, with only real native task
checkbox state normalized. The adopting Goal-First identity also binds each
path, mode and normalized hash. The raw inventory still identifies exact
bytes for planning review and mode-bound approval. For closure, preserve
the full relative layout and Git modes, including custom artifacts.

An opted-in Goal-First approval can record `contentDigest` by setting
`contentApproval: true` when displaying and replaying its approval card; the
propose-to-finish-ready continuation uses this binding by default.
The helper rechecks the old and new integrated parents and the covered
proposal, specs, normalized task state, contract and policy markers. Legacy
approvals remain SHA-bound. Direct non-journal delegated rebase authority
still requires a separately matching runtime assignment. Candidate, gate,
review and finish evidence continue to name the exact resulting SHA.

For prospective direct-edit readiness, a pinned `clean-rebase-review` bundle
retains the original approval and grant, review, reviewed and accepted heads,
original gate, and exact successor gate. `rebaseLineage` is replayed offline;
its ancestry, policy/content binding, range-diff and full patches must agree.
Only a declared mechanical companion union may differ: its result must match
the computed union, and one fresh zero-waiver packet must review the exact
successor and all affected companion paths. The original review remains bound
to its original head and the successor gates remain bound to the successor.
Missing or unproven evidence requires a full exact-head review.

An adopting parent may declare `openspec-mechanical-companions` as a JSON
`packages` map from canonical skill roots to exact repository-relative companion
files. Planning reports the matching version and inventory assertion lines with
their parent-file hashes. Out-of-scope companion edits are admitted only for a
scoped affected package and verified mechanical version/count changes; catalog
version changes must belong to a plugin that actually contains the scoped skill.
Other edits remain scope drift and need explicit authority.

An integrated parent can explicitly select `openspec-proposal:
propose-to-finish-ready`. Before drafting, the authorized `proposal`
`prepare` call seals the goal, scope, invariants, non-goals, applicable
review budget and finite minute ceiling in private `briefRecords`. Carry the returned `briefSeal`
through charter review and plan-only freeze. After committing the plan,
`brief-continue` checks the sealed freeze, exact clean planning bytes and
modes, scope, invariant and non-goal preservation, and a retained budget
observation. It emits a brief-bound local approval and grant with
`finishAuthorized: false`; the caller still performs local dispatch and gates.
The frozen outcome must exactly match the sealed goal. Any drift, missing
validation or review, or exhausted ceiling stops. Finish remains separately
authorized. The grant records the verified review budget or the remaining
legacy USD ceiling. Later reviews require ledger admission under that authority.

## Exact task child

For an adopted finish candidate whose direct parent has the accepted
contained zero-waiver result, retain `taskCompletion.reviewedParent` and
`taskCompletion.childGate` (a sealed `{file, sha256}` reference) in the
normal `finish-readiness` input. Keep the parent handover and its gate run
in the regular `handover` and `gateRun` fields. Use the child's actual SHA
in `head`. The original result is replayed against the parent and the
accepted action supplies the eligible task IDs. The verifier compares the
single parent and both raw blobs, rejects mode, syntax, unrelated checkbox
or other changes, and independently verifies the exact child gate run,
native completion and current spec promotion. The finish grant binds the
child. Avoid rewriting any parent evidence.

An adopted finish anchor retains `taskCompletion` with `reviewedParent`,
`acceptanceChild`, changed `taskIds`, `acceptedTaskIds`,
`reviewedGateReference`, the original `reviewedGate` descriptor, and the
original `handover` and expectation seals. The anchor's normal
`implementationGate` is the independent child gate. Keep the actual reviewed
SHA in `implementationReview.head` and the original review identity in the anchor and receipt, and keep the narrow
`{ reviewedParent, acceptanceChild, taskIds }` proof in the receipt.
Any other change follows the ordinary exact-candidate review route.

## Host configuration and finish triggers

A separately authorized planning, local execution or protected finish phase
must be in force before a contained review. For an adopting parent, the contained
runner uses the external host configuration hash and a durable pre-launch
claim shared across that change's configured phases. A run can select
`explicit` with its own separate exact single-run grant. Eligible verified
framing and transport retries, and an unchanged Cycle-1 approach reset,
consume the separate automatic recovery allowance; other retries require a
fresh distinct grant. Token mode reserves the declared worst-case tokens
before launch and retains every unreported hold across attempts, including
reservations left by an interrupted packet sequence. Malformed or unverified
telemetry fails closed without reducing the hold. Unlimited mode records
the run and its finite round, packet and count authority. Legacy USD
accounting retains its original settlement rules, including launched-only
accounting for halted runs when some cost was reported.
During automatic candidate execution, an
operator-signed grant can raise lower caps under the original plan parent's
ceilings. The reviewer verifies the independent operator key pin and binds
the grant to the exact approval, execution authority, plan and existing
ledger. Reservations and uncertain charges carry across extension and expiry.
See `references/review-candidate.md` inside the separate
`autonomous-implementation-review` package.

An adopting integrated parent uses Direct-CLI review. Select receipt-only proof explicitly in the integrated root contributor contract for later plans. Whole-file reads remain the default without a proof marker. Grok receipt-only hosts with concurrency 2 or 3 require exact separate qualification. Reserve every planned
packet session under the exact host pin and retained phase authority. Earlier
parent policies retain their original pinned verifier and spend scope.

For an adopting parent, the protected-finish remote readback supplies
`eventInventories` per PR chapter. The before-publication readback binds the
actual `sourceRef`. Before publication supply current complete `push`
inventory at the source ref and `pull_request` inventory at the exact target.
Before merge supply `merge` and `push` at the exact target. The observed
inventory binds candidate, repository, event, target, observation time,
reference, `verified: true`, `complete: true` and all activated trigger rows.
Each per-event push grant binds that same candidate, event and target plus
the protected finish reference. The decision expires after the bounded
readback window.

A standing row is `{id, repository, event, target, configurationSha256,
exposure, kind: "repository-check", costUsd: 0}`. Name the source by stable
identity including its installation and check where relevant. Compare the row
byte-for-field to a verified current observation. An unknown cost is
represented as null. Any nonmatch, paid job, deploy preview, tunnel or retry
requires the applicable distinct single-run approval and reservation. Keep the
complete inventory and the observed matches. Local execution does not
authorize activation.

## One bounded PR remediation

An adopted low-touch Goal-First finish grant may carry a finite
`remediationBudget` with `maxCycles: 1`. Protected finish can reserve one
genuine logic or custody fix against an exact failed PR check, verified scope,
regression-test paths, a settled-process observation and an unsettled finish
review-ledger hold under the pinned host. The durable reservation is not
released on failure. The caller supplies the local fix and a passing exact-head
regression gate; finish then verifies the complete PR-fix lineage and fresh
independent delta review, including regression and safeguard coverage, before
recording one completion. Scope expansion, planning edits, uncertain or
false-positive disposition, safeguard weakening and repeated cycles stop.
The hold is conservative: the actual review still needs its normal ledger
admission and may require additional available budget while the hold remains
charged. Retain the completion and regression evidence for finish-readiness
and protected-finish replay. No push or merge is granted by remediation alone.

## Optional candidate harness

Configure the host-owned `localHarness` in the external reviewer
`host.json`. Supply its exact raw file descriptor
`hostConfiguration: {file, sha256}` to delivery. The host-owned, pinned
CLI or local stdio MCP adapter receives the clean isolated checkout SHA.
Use `delivery-cli.mjs run-harness` only with the exact
`local-candidate-harness` grant. A binding with external exposure also needs
a distinct exact reservation. The adapter emits a generic schema-version-1
result with `harnessId`, `candidate`, `verdict`, `findings` and `observedAt`.
The host writes a schema-version-2 seal binding the result and its digest,
the exact host configuration digest, the pinned executable digest, the
harness ID and the candidate SHA. Retain the original seal as a read-only
file in a private host-owned directory outside the checkout, export,
request and worker evidence. Give delivery the `harness: {file, sha256}`
reference and independently pin the reviewer expectation with
`handover.expectFileSha256`. The private reviewer expectation's
`harness` must match delivery's reference. The reviewer gets a copy of the
seal through the attachment named in `snapshot.harness`.

When the task-only child becomes the head, seal a new result for that SHA
before pushing. A configured closure needs a fresh seal for its current
head in both absent and open PR states. Retain its reference in the host
finish readback as `closureCandidate.harness` and bind the independent
closure review to its digest in `closureReview.harnessSha256`. The
contained independent result and executable gates remain separately required.
