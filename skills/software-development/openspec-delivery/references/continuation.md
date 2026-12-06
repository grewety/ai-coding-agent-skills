# Continuation from repository truth

The short execution contract applies only after explicit project adoption and an
operator execution invocation. Installation or reading an example grants nothing.
Keep one orchestrator and one task-progress/Git writer; no second task table,
profile-local progress file, scheduler, lease or automatic backlog dispatch.

Before freeze or execution, follow [delivery-policy.md](delivery-policy.md).
It owns integrated-parent policy selection, contributor-contract alignment,
pre-execution approach-review gating and the continuous-goal stop contract.
Goal-First advances one approved local outcome where the verified integrated
parent opted in and the boundary is eligible. Task-Guided defaults to one
eligible group. A verified continuous-goal selection permits consecutive
eligible Task-Guided groups within the held limits.

## Select once

Use the named change, an unambiguous short slug via `change-name.mjs resolve`, or
verified current branch/package context. Without context inspect active packages
and registered change worktrees; one unambiguous unfinished change may be used.
Several independent changes are operator choices, never newest-first priority.
When a later step needs factual gate, readback, or review evidence, follow
[evidence-retention.md](evidence-retention.md) before narrowing a claim or
selecting a successor.
Inspect both the current checkout and the owning workspace: a plan may exist only
on its branch, not on the target. If active lookup fails, inspect exact archive
identity and confirmed refs before claiming absence. Duplicate active/archive
locations, competing writers, unknown ownership or inaccessible remote state stop.
Do not generate another ULID or copy artifacts to manufacture a match.

Read native proposal/design/deltas/tasks and the exact mode-specific approval, branch,
status, prerequisite evidence, gate output and any actual PRs/receipts. Use native
OpenSpec status/instructions to discover artifact readiness; that is not approval
or execution evidence. Never require a fake issue to obtain local task discovery.
Missing approval stops with one concrete request for the actual frozen plan or
Goal Contract, followed by separately bounded local execution authority.
An owned draft may first be frozen in a separate local planning commit under an
execution invocation's commit authority. Present the actual SHA and mode-specific
digest for approval before implementation. Under `no commits`, report this prerequisite
instead. Do not treat a branch tip, task checkboxes or editable issue as approval.
Record/reference the actual operator approval with its SHA/digest in retained
change evidence; on resume require that evidence or ask for the missing decision.
No mutable ownership/progress ledger is added to the common Git directory.

## Choose the unfinished boundary

| Observed state | Default next action |
| --- | --- |
| Incomplete or unapproved plan | Report missing native artifacts or request plan approval. Do not implement. |
| Owned interrupted outcome or task group | Resume only its unfinished work in the same workspace, keeping restrictions. |
| Approved Goal Contract, pending local result | Advance its single local outcome through alignment, gates and exact-candidate result review. |
| Approved Task-Guided plan, pending implementation | Select the first unfinished approved implementation task group in native document order whose dependencies are accepted. |
| Candidate frozen, gates/review incomplete | Complete gates/review for that candidate before selecting another group. |
| Local outcome or all approved groups accepted | Check exact candidate `finish-readiness` and offer `finish` when positive. |
| Open implementation PR waiting on checks or human review | Normal pause, not a failure. Read that pull request; do not open another. `next` does not merge it. Under finish already held, resume when the same SHA is approved and checks pass; otherwise request that same finish once. |
| Open PR blocked, or head no longer the reviewed SHA | Report the exact blocker. Renew gates and independent review before merging a changed SHA. Do not bypass protection or replay a timed-out write. The same finish resumes after the block is cleared. |
| Implementation already merged | Do not replay it; resume integrated verification/receipt/archive under existing finish authority, otherwise request it once. |
| Receipt/archive PR already exists | Read its actual head, diff, gate and merge state; resume it rather than creating competing closure evidence. |
| Closure merged, cleanup pending | Resume only authorized cleanup/issue closure; never recreate implementation or archive. |
| Change fully closed and cleanup verified | Report complete; no next change. |

In Task-Guided, one `next` runs one task group by default through its remaining local
verification, review and commits. A group is the native
heading/task-number group in `tasks.md`, not an invented phase. Explicit `group N`
is a scope restriction, not permission to skip unfinished dependencies. If grouping
or the boundary between implementation and remote/release tasks is ambiguous,
ask once; do not guess or tick external acceptance tasks because local tests pass.
Do not skip a blocked prerequisite to execute a later independent-looking group
unless the operator or approved plan explicitly selects that ordering.

Earlier operator restrictions remain in effect. `no commits` means keep changes
and report the uncommitted boundary; do not call a clean-candidate guard as if a
commit existed. `inspect` means read-only. Approval of a plan is not the invocation
that starts it. Changes to approved identity or authority require renewed
approval. Goal-First implementation choices and declared legacy assumptions
may adapt within the same Goal Contract. Recheck alignment at every phase and
after corrections. A correction stays in the same outcome or group under the
canonical orchestration correction loop:
eight cumulative automatic cycles or the narrower inherited group/authority limit.
Existing legacy two-cycle limits remain effective for their frozen changes.

## Local execution is automatic, not permissionless

Load `workspace.md`; create/reuse and bootstrap without asking the operator for
Git commands. Use native apply as implementation guidance with checkbox writes
mediated. When supported project roles are selected, automatically load
`autonomous-implementation-review` and dispatch through that host protocol.
Do not bypass its pane-selection approvals, manufacture a second model or use
`delegate_task` as a replacement for the supported execution/review role loop.
Without a supported independent reviewer, preserve the candidate and report the
review blocker. The implementer never approves its own work.

Use the [runtime decision](delivery-runtime.md) for dispatch, boundary,
correction and result. Run exact-SHA disposable gates, inspect evidence and
update only proved task boxes. Preview
exact path batches through `git-commit-message`, then under this invocation's
explicit autonomous local-commit policy stage/commit without another prompt.
Check the implementation evidence and exact result review before recording proved
ticks in the final candidate. A tick or evidence commit after review changes the SHA
and requires renewed gates and independent review at the resulting SHA.
Per-group verdicts do not substitute for review of the final delivery candidate.
Retain committed plan identity, candidate and review evidence; transient reports
are not completion. Retain correction/review attempt identities and dispositions
in change-owned evidence or verified review references; derive the effective
budget from them on resume. Missing cycle evidence is a recovery blocker, never
a reset to cycle zero. Do not ask to authorize every Git command already covered.

Keep distinct rejected-candidate, rejected-review and successor-disposition
records. A successor disposition names the rejected candidate/review and the new
candidate, carries the consumed correction/re-review cycles forward, and links
fresh gates and review bound to that exact successor SHA. Retain the old bytes
and hashes after a later pass; never overwrite or relabel rejection as acceptance.
The effective limit (including a narrower inherited two-cycle limit) is retained
across successors and resumes. Missing attempt
or cycle evidence refuses continuation until a separately authorized recovery
resolves it; a new filename or reviewer does not restart the budget. This is an
orchestrator procedure, not a product budget validator or persistent ledger.

Distinguish evidence-only additions from actual checkbox-only progress and
covered planning-text changes. Only real task checkbox normalization preserves
covered task identity; evidence additions do not approve a plan. Covered planning
drift refuses continuation pending separately approved recovery of the exact new
plan identity. Setting `--plan` equal to `--head` computes identity only: neither
approval nor commit authority, and no restriction or correction-budget reset.
Missing actual approval or unresolved operator restrictions still stop execution.

## Finish is one bounded terminal authorization

This section covers single-change finish. For the separately authorized
[Supervisor wave route](integration.md#supervisor-coordinated-wave-closure),
retain the pinned ordered membership, each implementation's evidence and
the shared closure grant. On resume, reconcile the original closure SHA, PR,
protected merge and per-member specs, archives, receipts and issue dispositions
before any further write. Never replay a settled merge or issue close.

`finish <name>` covers the named change's protected publication/integration,
post-merge verification, receipt and native archive, record-only closure PR,
issue closure after acceptance, and clean dedicated workspace retirement. It
never approves findings or risk, relaxes protection, deletes branches, publishes
a release, starts another change or authorizes unrelated remote writes. If an
earlier instruction excludes an action, ask only about that conflict. Confirm
actual repository/target and candidate SHA; if either is ambiguous, stop.
The current receipt guard requires every real checkbox task complete on that
reviewed candidate. Check exact-candidate current-spec promotion and identity
before protected publication, and evaluate external triggers before any
authorized push. A plan containing future tasks whose completion depends on
this same merge/receipt/archive is circular for that guard: report the exact
planning defect for native plan correction/reapproval, never tick prospective
outcomes or silently exclude those boxes. Keep terminal workflow obligations in
the lifecycle contract, not self-referential candidate-completion tasks.

Use `integration.md` and `guard.md`. Preserve candidate ancestry; the guard does
not support squash/rebase mapping. Required checks and human review are actual
project prerequisites, not configurable obstacles to bypass. Review and gates
must bind any changed candidate. Verify every remote write by exact readback;
unknown outcomes require readback before retry, not another PR or duplicate push.

Run gates on the actual integrated revision in an isolated verification checkout.
Spec sync/metadata/link corrections use native sync under finish authority, but
must be reviewed and integrated by the protected route with renewed gates on that
result before receipt creation. The record-only closure contains no product/spec
corrections. Never reapply a delta over newer accepted behavior. Use native archive
with the verified no-spec-update path only when current specs are already correct;
validate byte-identical movement, metadata and upstream strict checks.

Commit receipt/archive as separate factual batches. Keep the factual issue
reference in the closure PR and explain that explicit issue closure follows
verified integrated gates, protected closure merge and archive readback. An
automatic keyword can close an issue before the record is verified. Obtain
independent factual review, publish and merge the closure through the same
protected route and verify the published receipt bytes. Close the issue
explicitly under the named finish grant and verify the final state. Preserve
the inherited interpretation of original closure records. Then perform
`workspace.md` cleanup.

Closure ordering is local closure gates, then fresh independent factual closure
review at the exact closure SHA, then separately authorized publication. Retain
distinct implementation-review identity/session and candidate gates, integrated
verified revision and integrated gates, closure SHA and local closure gates, and
fresh closure-review identity/session. Do not reuse or relabel implementation or
integrated evidence as closure gates/review. Use the factual checklist in
`integration.md`: stored/original hashes, wrapper round-trips, archive identity,
and source/claim completeness. These are procedural obligations; structural JSON
validation does not authenticate a real reviewer or enforce lifecycle ordering.

Report change/group, workspace/branch, actual plan/candidate/review identities,
executed commands/results, remote readbacks when applicable, remaining boundary
and at most one short next invocation. A printed prompt is not an executed action.
If terminal scope is blocked, report the precise decision instead of claiming done.


<a id="recovery"></a>

# Recovery before mutation

Preserve all work and evidence. This helper never repairs failures or authorizes
Git/GitHub writes. Recovery starts by reading exact local refs and dirty state,
issue/assignment/activation, candidate/review, actual PR heads and target history.
A failed command or unknown remote result is not proof of absence.
Use [evidence-retention.md](evidence-retention.md) to preserve failed output,
rejected reviews, historical extracts, fresh corroboration, and explicit gaps
without rewriting the original record.

| Observed state | Required bounded response |
| --- | --- |
| Dirty/unowned checkout, conflicting run or ambiguous operator | Stop and retain paths/refs; operator chooses ownership and safe next action. No reset, discard, silent unassignment or competing executor. |
| Proposed plan changed after approval | Reapprove named changed scope/gates and digest before continuing. Preserve previous approval and evidence. |
| `DIRECTION_DRIFT_CHOICE` | Report the exact conflicting clause and preserve both authority and prior evidence. A declared in-scope assumption adaptation with evidence can proceed under the held Goal Contract. |
| P1–P8 incomplete or handover unverified | Reconcile the exact target, companion inventory, workspace and sealed evidence through the runtime. A fresh paid probe or retry needs separate authority. |
| Declared UI or external gate pending | Retain local exact-candidate results. Wait for the specific loopback evidence, separate preview/external authority or preview review. A failed run requires verified cleanup before any separately approved retry. |
| Candidate changed after review | Run gates and independent review on the new exact candidate; do not relabel old review. Use the canonical correction loop and retained cumulative count: eight automatic cycles or a narrower inherited group/authority limit (including legacy two-cycle limits). |
| Push/comment/PR write timed out | Read the exact target and intended content back. Resume only from known state; do not replay a possibly successful write blindly. |
| Open PR waiting on review or checks | Not a failure and not a second pull request. Resume under finish from the actual head and review state. |
| Implementation already merged, no receipt | Verify actual merge and target, run missing integrated gates, then prepare the same change's truthful receipt/archive. Do not reapply implementation. |
| Integrated gate failed | Keep completion blocked, preserve failure output and obtain explicit repair/revert authority. Checked tasks do not mean accepted integration. |
| Receipt/archive PR already exists | Read its exact head/content/merge state and continue that closure path. Do not create competing receipts or rewrite previous failed evidence. |
| Current capability spec differs from an older delta | Reconcile against current target explicitly; never reapply an old MODIFIED block over newer accepted behavior. |
| `CURRENT_SPEC_PROMOTION_UNVERIFIED` | Report the exact capability, path and deficiency. Correct the implementation candidate, validate metadata and delta parity, and repeat exact-SHA gates and review before requesting protected finish. |
| Target advanced after verification | Re-verify a named revision unless the guard accepts exact record-only movement/new evidence; changed product/config/current-spec content is never excused by a declared prefix. |
| Closure merged, cleanup interrupted | Verify closure/acceptance and request only bounded cleanup. Do not create another PR attesting the closure or report cleanup before readback. |

Summarize observed state, retained work, exact evidence identities, blockers and
one operator decision. An operator handoff is not an unattended resume token,
permission to change merge settings or authority to start another change.
