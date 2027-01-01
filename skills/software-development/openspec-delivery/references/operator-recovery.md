# Operator recovery

The Driver collects observations. The operator owns the key, revocation source,
disclosure and grants. The independent reviewer assesses the held evidence.
Keep this journal outside both checkouts. Native tasks remain authoritative.

## Diagnose

Run `node scripts/delivery-cli.mjs recovery --input QUERY` from the installed
package, with optional `--json`. Supply `held` and optional `additions`. Use a
single change, phase (`planning`, `implementation` or `review`), stop description,
blockers array and absolute UTC deadline in epoch milliseconds. Populate
`limits` and settled `usage` for corrections, rounds, reviews, minutes, packets,
invocationTokens, runTokens, changeTokens and usdMicros. Supply outstanding
`held` amounts and worst-case `projection` for every resource. Include uncertain
amounts in holds. Use only verified balances and the tightest applicable caps.
Missing telemetry cannot justify a zero. A preview never grants admission.

## Prepare evidence

For journal operations give the CLI the canonical repo, change, target SHA and
`operatorRecovery` object. Use the same records layout on every invocation.
Create one private empty directory at `<change records>/recovery/<change>`
under exclusive custody. Keep the directory, original snapshot and current
predecessor hash through every rotation. Never replace or truncate a ledger.

- `operatorRecovery.held` adds exact inputs, history and rules digests, authorFamily,
  priorSessions, findings and proof (complete, selected, receipt digest and
  verdict). For implementation and review, bind the exact candidate SHA and
  the verified delivery mode as `mode: "goal-first"`. Identify every writer
  on source holds, planning holds with a preserved draft and advances out
  of planning. Supply a nonempty `implementers` list of objects with
  `family` and `session`. For one writer, the `implementerFamily` and
  `implementerSession` pair also works. Use one format per record.
  Assessors must be independent
  of the author family, every implementer family and all prior sessions.
  No implementer session may close a finding.
  Task-Guided source recovery stops before assessment. Keep the existing task-group limits. Cite grounded IDs,
  scope, severity, path, line, impact and evidence. Set ambiguous and security explicitly.
- `trust.policy` binds original parent, recovery revision and integration SHAs,
  sourceChange, ancestryVerified, independentAcceptance, originalReplay and
  mapping digests. For direct assessments and review reservations, pin ledgerRoot,
  ledgerIdentity, changeIdentity and hostSha256 from the start, even without
  a low-touch policy.
  The integrated rule must contain `<!-- openspec-operator-recovery: v1 -->`.
  Retain `integrationEvidence` as a sealed observation of independent acceptance
  with verified, independent and accepted true, change, revision, integration,
  originalReplay and mapping. Verify those observations outside the subject.
- `trust.ledger` names the private directory. Use independent `trust.key` and
  `trust.revocations` file and sha256 pairs. Reuse the execution extension's
  Ed25519 SPKI publicKey file. Pass `--operator-key FILE --operator-key-sha256 HASH`
  separately on every CLI use of operatorRecovery. Never accept pins from a grant.
  The signed revocations grant has kind revocations, sequence, revoked ID array,
  issued and expires. Preserve revocations and increase sequence on updates.
- `previous` starts null. Pin each returned head independently before another
  action. Refuse uncertain writes, stale locks or an unexpected predecessor.
  For offline inspection supply offline true and observedAt with historical
  pins. Live use requires refreshed operator inputs and the actual clock.

## Record a transition

Only under explicit authority, `record-recovery --input REQUEST` with the key
options appends one event. Use canonical recursively sorted compact JSON and a
final newline for SHA-256 digests and Ed25519 signatures. A signed event contains
grant and standard base64 signature. The grant binds schemaVersion 1, unique id,
kind, change, phase, issued, expires, previous, policy digest and snapshot digest
of held. Example payload fields for independent decisions follow.

| Kind | Additional fields |
| --- | --- |
| assess | route with qualified, readOnly, family, session, runtime digest, disclosure and route name |
| cycles | settled assessment digest, actions such as correct and review, additions such as `{"corrections":1,"rounds":1}` |
| advance | nextPhase, candidate, inputs, mode, correctionsUsed, spend, cumulativeUsed when tracked and sourceLimit and writer identities on leaving planning |
| source | implementerFamily, implementerSession, before and candidate SHAs, unchanged inputs, sorted paths, rejected evidence reference digest and gateEvidence digest |
| integration | candidate, inputs, published, mergeCommit, integrated, finishReference, evidence, checkpoint and remote |
| disposition | assessment digest, actions freeze and dispatch, disposition containing exact finding, owner, remedy, gate and evidence |

The assessment slot permits one qualified read-only inspection after explicit
disclosure. Supply exact reviewed inputs, findings, history and applicable rules.
Record a verified settle event with previous, reservation ID, actual resource
usage and assessment (sound, feasible, agreement, coverage, safe ID list,
rationale and evidence digest). Disagreement stops admission. A new increase
requires fresh evidence. Keep costs and counts across retries.

For a validated planning repair retain previous, unique id, before and successor inputs,
both strictExitCode and metadataExitCode, amendment, priorPlan and implementation
digests. In each `repair`, list the planning repair author and every preserved
draft writer in a nonempty `implementers` array of `family` and `session`
objects, including anyone who began work after the hold. For a single
writer, the `implementerFamily` and `implementerSession` pair also works.
Use one format per repair. Each writer must differ in both family and
session from the assessor of every grant funding that repair. Charge
the repair once regardless of writer count.

For close retain previous, finding id, exact inputs, independent session and family,
gate, gateEvidence and clean selected proof. The orchestrator authenticates these
verified observations from retained artifacts before recording them. Supply a
separate observation file and sha256 pair matching each of these three events. Never
accept observations from the subject or rely on a status string alone.

## Moving between phases

Keep the original held snapshot and journal. Sign `advance` with the current
phase and predecessor, verified Goal-First mode, committed candidate and
inputs, source correctionsUsed and current ledger spend. Resolve every open
planning obligation before advancing. On leaving planning, sign sourceLimit
as the tighter correction ceiling from the frozen Goal Contract and local
execution grant. Verify it again at delivery. When tracking cumulative usage,
sign cumulativeUsed as the journal total plus correctionsUsed on leaving
planning. Later advances retain the journal total without adding those
corrections again. Stay within the effective cumulative limit.

Move from planning
to implementation or review, from implementation to review or finish, or
from review to finish. Execution reviews use the review phase. Close open
obligations before finish. An advance grants no work. Obtain a fresh
assessment and signed cycles for each increase in the new phase.

For initial dispatch at the plan, omit the head to use the plan SHA. An
explicit head must match the journal. After a signed planning advance to
implementation, ordinary corrections may proceed without a `cycles` grant
in implementation and its subsequent review while the advances remain live.
Check blockers, remaining source capacity and any cumulative ceiling before
each correction. Charge each applicable counter once. Without a funding
grant, exclude every prior assessor family and session from writing.

On advance from implementation to review or finish, bind the first implementation candidate
(C1) once if it descends from the recorded plan, committed planning inputs
are unchanged and no source correction has occurred since handoff. Require
an empty source history and the original handoff count. Identify every writer
using `implementers` or the single family and session pair. This binding
consumes no correction. Keep all writers excluded from assessment and
closure. Subsequent advances must match the current candidate exactly.

The journal retains prior usage, revocations and obligations. Unused cycle
allowances expire at transition. Count settled and reserved reviews across
phases. For example, after consuming 13 reviews against an original 12,
a fresh review increment of one permits 14 in total. Check the phase round
limit separately. Implementation accepts only correction increments.
Finish accepts only review and round increments. Finish readiness can
verify the exact completed result. Dispatch, boundary continuation and
additional corrections remain blocked in finish. Once integration is
recorded or finish begins, delegated delivery can only accept an exact
completed result. Spare correction capacity does not reopen work.

## Source corrections

Use a signed `source` event after each authorized implementation or review
correction. It consumes one phase correction and one cumulative correction
when tracked. It grants no additional capacity. Each cycle retains the
assessor family and session. The source writer must differ from both for
each grant funding the correction. Active increments apply in journal
order for each counter. Within the original limits use the first active
correction grant when present. Include the current spend
observation for the pinned ledger. Sign the current candidate as `before`,
the single direct child as `candidate`, the exact changed file list and the
digest of fresh gate evidence for that child. Keep planning inputs unchanged.
Use the same rejection reference in the corresponding delivery history
entry. Pass the current candidate SHA to the orchestration correction decision.

Each new source commit reopens all deferred IDs. For each close, supply the
current candidate in both the event and the independent proof. Bind the
signed gateEvidence and a fresh receipt. Publication requires that candidate
or its direct native task-only child with unchanged normalized planning files.
A different source revision requires a new signed correction and fresh proof.

Use the current journal phase for both dispatch decisions. Verify an exact
completed result even after expiry or review-only recovery with no source
event. Dispatch, correction and boundary continuation require live authority.

After exact closure and protected integration, seal source work with a signed
`integration` event. Bind the reviewed candidate and inputs, published SHA,
merge commit and integrated head. Use the protected finish grant reference
as finishReference. Pass the verified prepare-closure report, checkpoint and
remote readback as separate file and sha256 pairs in observation,
finishCheckpoint and finishRemote. Sign their hashes as evidence, checkpoint
and remote respectively. Preserve reviewed files through the merge. Only
archive and spec stamping may use the integrated publication base. Obtain
separate finish review authority for the archive diff against that base.
Every `push-triggers` call requires `repo` and `change` to locate recovery
holds, even without recovery. Use the same `recordsRoot` as the change.
All external-store commands, including `archive-change`, `finish`,
`contribute` and `renew-contribution`, use the current working directory
for both custody checks and command execution when `repo` is omitted.
Archived closure candidates cannot use `push-triggers`. Use the protected
`finish` route with the retained finishCheckpoint and implementation head.
Close and integration only record evidence. They remain available past the
work deadline or without spare assessment capacity. Current custody, fresh
signatures where required, revocations and exact proof still apply. New
assessments and grants remain subject to the deadline and resource checks.

## Resume

Use the current journal binding in private review admission and delivery
requests. For extended charter packets derive recoveryBinding with
`charterBinding` from the exact post-correction inputs. Verify retained
packets against the ceiling recorded at repair, even after a later grant
or expiry. New packets and corrections require live authority. Keep trust files
out of exports. Conditional local acceptance binds the open IDs and disposition
digest to the frozen plan, approval and grant. Require fresh exact review,
authorized freeze, reapproval and alignment after amendment. Hold publication
until all fixes pass their named gates and independent verification. Existing
finish and spend checks still apply.

## Accounting and successor evidence

Use private canonical files up to 64 KiB for individual recovery events, keys
and revocation snapshots. Keep reports separately and bind them by digest.
Set held.custody to the directory identity from reviewLedgerIdentity using
the canonical ledger path and bigint stat. Include a cumulative limit and
usage when the shared eight-correction ceiling applies.

For a low-touch parent, supply ledgerRoot, ledgerIdentity (root),
changeIdentity (change directory) and hostSha256 in trust.policy. Run the
journal query before each signed action and include its spend object in
the signed grant. The Driver verifies the ordinary ledger again under its
change lock. The recovery anchor beside the normal change anchor also binds
later review admission, including other phases. Carry operatorRecovery in
private admission through closure. Charges persist across phases. An
unsettled reservation, missing anchor or changed custody stops admission.

For a conditional predecessor, retain its full conditionalIdentity and
operator journal reply pin in revision. An exact in-scope `changes:` reply
permits revision only. Use the original planDigest as
priorPlan. Retain the implementation digest and preserve the original branch
state before returning to the frozen plan. Record a validated repair and
obtain exact independent review. Record each closure separately. Reuse a
session only for the same clean receipt and identical repaired inputs.
For legacy proof, hash the canonical retained review with its trailing
newline. Obtain separate successor freeze authority and a new reply. For dispatch
supply an alignment observation (file and sha256) with verified true, change,
new plan, inputs, preserved implementation digest and status isolated or
reconciled. Never resume from the old approval.

Each further repair reopens every deferred finding. Keep the same priorPlan
and preserved implementation digest across repairs. Close all findings on
the latest inputs. At publication, compare committed planning files at the
operation's base, candidate or head with the frozen plan. Only native task
checkbox progress may differ. Retain the signed packet extension with its
reservation and keep the original token limit. Count settled assessments
and paid failover commitments together against the change USD limit.
