# Delivery policy and planning identity

Delivery owns policy selection, freeze stops, contract alignment and continuation. The optional
`autonomous-implementation-review` package owns approach-review protocol and worker
execution through qualified adapters. No automatic package dependency is added.
If either optional policy is selected and that package is unavailable, stop before
freeze or execution. Its core checks need no Hermes or Herdr installation.

Direct-CLI proof comes from the verified integrated plan parent. Whole-file
read is the default. Both explicit levels bind review evidence to the original
parent, exact host pin, and actual reviewed identity.

## Read-only inventory and integrated parent

Resolve `<guard>` to this package's `scripts/change-guard.mjs` and invoke through
the host terminal. The following templates read only; they do not authorize Git
writes, a reviewer launch, policy adoption or plan approval:

```text
node <guard> planning-worktree --repo <absolute-root> --change <full-name> --parent <full-integrated-parent-sha> --target <verified-integrated-target-sha>
node <guard> planning --repo <absolute-root> --change <full-name> --head <full-plan-sha> --plan <full-plan-sha> --target <verified-integrated-target-sha>
node <guard> policy-context --repo <absolute-root> --change <full-name> --plan <full-plan-sha> --target <verified-integrated-target-sha>
```

`planning-worktree` reads the draft, including untracked specs, against the
verified integrated parent. `planning` reads the committed tree. Both include
the repository config, change metadata, proposal, tasks, design and specs under
the selected inventory policy. The policy-bound forms above also include
`adr.md` for adopted Intent-Driven changes. Without the parent or plan and target
arguments, the inventory uses the legacy layout. Use the policy-bound committed
`planning` invocation at the frozen SHA for the approval inventory, and
`policy-context` to verify its integrated parent and planning modes.
Evidence files are excluded.
Both return raw-file SHA-256 `inputs`; only committed `planning` also returns the
normalized path/mode-framed `planDigest`. Checkbox-only progress preserves that
digest but changes raw task hashes. Never compare execution progress to draft raw
hashes: compare the retained approach review to the frozen plan's raw hashes,
and current planning to the approved normalized digest via the candidate guard.

Worktree reads require an isolated, operator-serialized workspace, regular UTF-8
files, no symlink components, bounded file sizes and valid native task syntax.
They are observations, not an atomic filesystem snapshot or a lock. Re-enumerate
and re-hash after review and again at freeze; any addition, removal or edit
invalidates the prior observation. Do not clean, stage or commit to obtain hashes.

Before a prospective freeze, verify the intended sole parent as an ancestor of
the actual integrated target revision using read-only Git ancestry inspection.
Read policy only from that parent's contributor contracts. Do not create a plan
commit merely to discover whether it was permitted. After freeze and before
execution, `policy-context` requires a single parent and proves that ancestry
again, returns frozen planning inputs/digest, parent/target identities, native
contract hashes and the full parent-to-plan `changedPaths` without rename hiding.
The target must already have been verified as integrated: a local feature ref or
an arbitrary SHA is not remote integration evidence. The guard does not fetch or
prove protected integration. Ordinary candidate checks do not substitute for this
policy gate; run both.

## Contributor-contract authority

Read every applicable integrated `AGENTS.md` and `CLAUDE.md`, plus explicit
contributor-contract designations and their recursive child-contract indexes.
A mere README mention is not a designation. Retain the exact parent blobs and
hashes for any custom contract, as well as the guard's native contract hashes.
Resolve designation ambiguity with the operator, not a Markdown-link heuristic.

Import the pure functions in `scripts/delivery-policy.mjs` from Node 22+:

- `contractChangePaths({ declared, changed, designations })`: supply all file paths
  declared by the planning artifacts and all plan-diff paths. `designations` are
  explicit `{ parent, path }` edges from the integrated contract/child-contract
  index, not arbitrary prose mentions. Any AGENTS.md/CLAUDE.md at any path is a
  contract; custom paths count only through that explicit designation chain.
- Compare those paths to the approved plan's `declaredContractPaths`. An undeclared
  path stops for operator disposition. An in-scope declared edit is ordinary
  implementation work, not a separate operator checkpoint or notification.
- `contractAlignment({ declared, changed, head, review })` checks the exact-candidate
  independent alignment review: head, paths, reviewerSession, implementerSession,
  readOnly, goalAligned, materialConflict and retained reference. Uncertain alignment
  or a material scope/authority/safety/external-write/dependency/evidence conflict stops.
- `bindContractGrant` and `verifyContractGrant` remain read-only compatibility
  helpers for retained older grant records, not a new mandatory approval step.
  Existing frozen plans retain their integrated-parent authority and restrictions.

Any working-tree or committed unintegrated contributor-contract edit is inert for
its own change through integration. Authority, review, commit and continuation
rules remain those of the integrated plan parent and approved frozen plan. New
rules become effective only for later changes after integration, never because
an independent reviewer found the edit goal-aligned.

## Policy selection and legacy plans

`resolveDeliveryPolicy` consumes `phase: freeze | execute`, verified `context`,
`selection`, `contractPaths`, `declaredContractPaths`, and optional review and
legacy evidence. Context contains `change`, `parent`, integrated `target`, `inputs`
and `ok: true` only after actual ancestry verification. For prospective freeze,
`plan`/`planDigest` can be null; execution requires full literal frozen identities.
Selection contains that exact parent `revision`, retained contract-readback
`reference` and explicit boolean `preExecutionReview`/`continuousGoal` decisions and optional `approachConvergence` decision.
These are derived observations of contributor policy, not a new configuration
file or permission flags. Never infer them from the working-tree contract.

- Without explicit parent selection, use Task-Guided, single-group continuation
  and existing plan approval behavior. Later policy applies only to later plans.
- With pre-execution review and no explicit convergence selection, retain the strict literal no-findings, empty-findings and empty-limitations gate. A working-tree edit is inert for its own change.
- With explicit `approachConvergence: true` in the verified integrated parent and pre-execution review selected, use the charter-v1 bounded procedure in orchestration’s `references/portable-core.md`; supply its matching acceptance with `policy: "charter-v1"`. Selection never grants a launch or writes.
- With pre-execution review: invoke the orchestration core's approach protocol,
  re-hash all inputs, and retain its `reviewReadiness` result. Supply the matching
  `reviewAcceptance` (`action: freeze-ready`, complete `inputs`, retained `reference`)
  and `orchestrationAvailable: true`. A draft/partial/recommended review cannot
  satisfy the gate or approve execution. Freeze still needs separate commit
  authority and subsequent operator approval bound to its actual SHA/digest.
- With continuous-goal in Task-Guided, an execution invocation advances
  consecutive eligible groups of that same approved change within restrictions,
  budgets and stops.
  Delivery owns that decision; the core is not a scheduler or a second task list.
- Verified legacy evidence that a frozen plan predates adoption of the integrated-
  parent integrity guard defers that guard until the next
  freeze/refreeze. Supply `legacy` with exact `plan`, `planDigest`, retained
  `reference`, `verified: true` and `predatesIntegrityGuards: true` only after
  evidence readback. Keep historical parent-policy selection, approval and all
  other execution restrictions. Do not fabricate authority or infer legacy status
  from age, missing evidence or a failed new guard. Freeze has no legacy exemption.

These helpers check structure and consistency of supplied observations; they do
not authenticate approvals, parse natural-language contracts, inspect remote
state, run reviews or enforce process permissions. A true boolean without retained
readback is not evidence. The Driver owns the complete input inventory and
semantic policy/path interpretation; the independent reviewer verifies both.

### Named historical-successor exception

Only until `profile-oriented-autonomous-orchestration-01m7d0f7jvv3wyg9ng26fq2w99`
integrates, its successor freezes/execution use pinned integrated policy base
`ae6488e23414a07d12959bf22bcd283b84d9d8a3` plus explicit recovery, exact-plan approval
and execution grants, not its unintegrated successor parent's contracts.
This exception authorizes no reset, applies to no later change and waives no
other identity, review, approval, execution or contributor-contract guard.

For this path only, retain independent read-only verification of the sole parent,
target, pinned base integration, preservation chain and complete planning identity.
Use `planning` for frozen raw hashes/digest; do not falsify a `policy-context` pass
or invoke its ordinary integrated-parent gate expecting it to authorize recovery.
Supply that retained context to `resolveDeliveryPolicy` with `ok: false` and an
explicit `recovery` observation binding `change`, `parent`, `target`, `plan`,
`planDigest`, `inputs`, the exact `policyBase`, `integratedBaseVerified: true`,
`changeIntegrated: false`, `identityVerified: true`, `preservationVerified: true`,
`reference` and `recoveryReference`. Execute additionally requires separate
`approvalReference` and `executionReference`; a prospective provisional freeze
uses null plan/digest and still requires its explicit recovery/freeze grant.
Selection must cite the pinned base revision. Independently verify the fresh
successor review under orchestration's `acceptSuccessorReview` before approval
or execution, regardless of the base's optional-policy selection. The helper
does not authenticate these observations or turn the provisional freeze into
review acceptance. Expired, missing or mismatched recovery evidence stops.

## Continuation and stop boundaries

In Task-Guided, resolve actual native tasks in document/dependency order after
each accepted group. Resume interrupted work and incomplete candidate verification first. Keep
one Git/task writer and the original invocation's restrictions; a bare `next`
does not lift them. Default single-group delivery stops after one task group.
Continuous-goal proceeds only if selected at the integrated plan parent, with no
narrower group restriction. Never start another change or remote write.

`continuationDecision({ policy, change, group, authority, restrictions, observed })`
is a pure decision check, not a launcher or durable progress ledger:

- `policy.continuation` is `single-group` or `continuous-goal` from selection.
- `group` has native `id`, declared `stop` and a positive finite `{ limit, unit }`
  budget, optionally inherited from `authority.budget`. Budget observations use
  that same unit and retained consumed history; no reset on resume.
  When both budgets exist, `observed.authorityBudgetUsed` independently measures
  the authority budget in its own unit; a larger group budget cannot mask exhaustion.
- `authority` binds the same `change`, approved `plan`/`planDigest`, actual execution
  `reference` and separate `approvalReference`. `restrictions` retains `inspect`,
  `noCommits` and a selected `group` or null; other operator limits also still apply.
- `observed` names current `plan`/`planDigest`, `ownership: exclusive`,
  `dependencies: accepted`, `gates: pass`, `review: pass`, `host: ready`,
  `humanInput: none`, `stopReached: false`, `remoteRequired: false`,
  `nextChange: false`, consumed `budgetUsed` and accepted `completedGroups` within
  this invocation. These describe the boundary being left, including any prior
  candidate. At initial dispatch, explicitly record successful preflight gates
  and satisfaction of applicable review requirements, never imaginary worker tests.

Any absent/unproved observation, missing authority, failed gate, unresolved review
finding, conflicting ownership, host block, remote boundary, next change, declared
stop condition reached, absent budget or stop condition, exhausted budget, native
human-input wait, or approved-plan/digest mismatch stops advancement. Native input
is automatically exposed by the qualified adapter in the same session; delivery
suspends without answering, replaying or substituting. Denial, timeout and failed
exposure remain blockers. Approval resumes only that worker within existing scope.

`inspect` returns a read-only assessment without bootstrap, dispatch or Git writes.
`no commits` preserves the uncommitted boundary and never claims a clean candidate;
do not bypass the mandatory independent-review gate to advance. The decision's
`commits` field describes allowed local scope, not completed operations. Only the
orchestrator updates proved task boxes and previews authorized commits. Every
subsequent group repeats the gate, without a new plumbing prompt. `finish` remains
separate named publication/closure authority; these policies never grant it.

## Worker handoff, corrections and iteration caps

For a selected terminal route, require orchestration's `readHandoff` and
`references/worker-handoff.md` before using worker output as evidence. Completion
with findings is valid execution, not acceptance. Missing/invalid handoff leaves
the group incomplete. Recheck actual output paths/hashes, approved-plan/digest,
gates and independent review; only the Driver updates tasks.

Use review-record continuity for routine in-scope failures/findings. The Driver
performs authorized direct repairs; a selected sub-worker follows orchestration's
canonical `correctionDecision` and qualified handoff. Preserve earlier frozen
role bindings. Do not prompt merely to approve an already-granted repair, waive a
failed gate or advance a later group. Changed Task-Guided planning identity or
changed Goal Contract inputs pause execution for fresh identity, any selected
planning review and renewed approval in the applicable mode. Missing
authority, native waits, material conflicts or exhausted budgets remain stops.

`workerContinuationDecision` is separate from group advancement. Every iteration-cap
handoff must pass it; no route may bypass this decision.
Group advancement with `observed.workerStatus: capped` stops and directs the caller
here instead of treating the cap as accepted progress. Supply actor and
orchestrator, equal `before`/`after` bounded assignments, nativeTasks observations,
verified complete retained `history`, previousSession, nextSession, `cappedProcess`
and observed
facts. Boundaries contain change/group/task/action, workspace, plan/digest, role,
outcome, acceptance, scope, restrictions, stop, authorityReference and finite budget.
Use the native task id itself as action: a label cannot mint another allowance.
Read nativeTasks from the approved plan and current task progress; never split a
capped action into invented task ids, relabel it or restart a session to reset the limit.

Observed facts must bind status capped, fresh positive session identity readback,
onTrack with progressReference against the unchanged acceptance, one unfinished
in-group action, a fresh same-role session through the same qualifiedRoute, and
positive groupBudgetRemaining and authorityBudgetRemaining. They explicitly deny
nativePrompt, failedGate, drift, contradictory evidence and stopReached. A reviewer
remains readOnly and never inherits the implementer's conversation. Any absent
observation or unsupported route stops. This is not a self-continuation token.

Before launch require verified quiescence, not an idle screen or cap alone.
`cappedProcess` is the independently retained exact tree binding: session, positive
pid, startIdentity (rejects PID reuse) and treeIdentity (the retained tree inventory
reference). `observed.quiescence` repeats that `process`, carries
`identityReadback: { process, verified: true, immediate: true, reference }` and a
retained proof `reference`. The adapter must positively read back identity
immediately before stopping only that exact tree and verify termination
(`method: terminated`, `terminationVerified: true`), or prove that exact tree
cannot still write (`method: non-writing`, `cannotWriteVerified: true`).
Retain the proof and all session evidence/scratch before any fresh worker launch.
Failed identity readback preserves the process and forbids continuation; missing
or unverified quiescence also blocks it. No helper signals or cleans a process;
these are adapter observations, not a task-3 qualification or a self-attestation.

Retain the returned record before launch with both session ids and the complete
quiescence proof. It consumes the
one allowance per change/group/native task, independent of session, role or label.
A second cap stops. Never inject into the capped session or resume a broader goal.
A new artifact directory links its predecessor but does not reset this count.
Budget exhaustion is a stop, not an iteration cap. Existing integrated handoff
gates still constrain already-frozen changes; this source revision grants no new
handoff authority to the change implementing it.

## Mode selection and local result

The optional integrated root contributor marker is
`<!-- openspec-delivery-mode: goal-first -->` on its own line. The guard reads
it from the frozen plan's verified integrated parent, using root `AGENTS.md`
or root `CLAUDE.md` when `AGENTS.md` is absent. A change's own marker edit
is inert for that change. A missing, ambiguous or inactive marker, a legacy
plan, a prescribed method, ordered dependencies, staged authority, or an
unproved reversible local boundary selects Task-Guided. Supply the observed
`reversibleLocal`, `prescribedMethod`, `orderedDependencies` and `stagedAuthority`
booleans as the `deliveryBoundary`. Keep the frozen interpretation on resume.

Goal-First uses one fenced `openspec-goal-contract` JSON block in the native
proposal and at least one native spec delta. Its v1 fields are

| Field | Meaning |
| --- | --- |
| `outcome` | The local result being approved. |
| `scope` | Allowed repository-relative paths or directory prefixes. |
| `invariants`, `nonGoals` | Explicit hard requirements and excluded outcomes. |
| `adaptableAssumptions` | Named legacy assumptions that can be revised within the same contract. Use an empty list if none apply. |
| `acceptance`, `gates` | Verifiable criteria and the exact ordered command argument arrays. |
| `localAuthority` | An explicit `commits` boolean and a declared `stop`. |
| `budgets` | Maximum active `minutes` and cumulative `corrections`. |

Use one native local outcome checkbox and place external closeout predicates
outside that checkbox. The Goal Contract digest binds the contract, integrated
policy revision, OpenSpec config, change metadata and spec inputs. Native
checkbox progress and implementation decisions preserve the digest. The guard
checks frozen task wording, changed paths and approved acceptance commands.
Approach review, where selected, still covers all raw draft planning inputs.

Normalize independently retained authority into two v1 records. The first has
`kind: "exact-goal-approval"` or `"exact-plan-approval"`, `approved: true`,
`verified: true` and a stable `reference`. The second has
`kind: "local-execution-grant"`, `verified: true`, its own `reference`,
a matching `approvalReference`, `localOnly: true`, finite `budgets`,
`commits` and `stop`. Both bind `change`, `workspace`, `plan`,
`planDigest`, `mode` and `policyRevision`. Task-Guided also carries
`eligibleGroups` and the inherited continuation `budget`. The grant and
selected group can narrow time, corrections and commits independently.
One operator reply can express both decisions if each record identifies
its own authority.

At each phase and after each correction, retain alignment of Goal-First
`scope`, `invariants`, `nonGoals`, `acceptance` and `localAuthority`,
or Task-Guided `frozen-plan`, `order` and `localAuthority`. Each
is `aligned` or `conflict`. Record in-scope assumption adaptations as
`{assumption, evidence}`. Conflict returns `DIRECTION_DRIFT_CHOICE` with
the affected clause. Missing ownership, unrecoverable host failures, declared
stops, exhausted time or correction budgets and separate authority needs
also stop or queue the run. An actionable in-scope failure consumes the
held correction budget. Retain its rejected evidence and successor; repin
gates and independent result review every time the candidate SHA changes.
See [delivery-runtime.md](delivery-runtime.md) for the runnable interfaces.
## Prospective short proposal policy

The verified integrated plan parent can select
`<!-- openspec-proposal: propose-to-freeze -->` once in its root contributor
contract. The packaged guard reads the committed parent. A missing or ambiguous
marker leaves short planning on the uncommitted draft boundary. The policy
observation defaults to false for legacy and recovery plans. Planning may
assess its draft mode before review. Only a complete matching review under the
selected policy can satisfy a required review gate at freeze or execution.
See [short proposal and operator checkpoints](operator-workflow.md).

An integrated parent may instead select `<!-- openspec-proposal:
propose-to-finish-ready -->`. Its brief-bound continuation requires the sealed
brief, strict validation, accepted charter review, unchanged frozen planning
and remaining ceilings. It emits local authority only; protected finish stays
separately authorized. The current project marker remains `propose-to-freeze`.

A root `openspec-low-touch` marker is interpreted only at the verified
integrated parent. Follow [integrated low-touch delivery](low-touch.md) for
its schema inventory, paid-review, harness, exact task-completion and
protected event policies. Frozen legacy approvals keep their original hashes.
## Intent-driven ADRs and design evidence

The adopting project's integrated contributor contract selects staged ADR
custody with `<!-- openspec-intent-adr: staged-v1 -->` and bounded low-touch
inventory. The OpenSpec project default or change's literal `schema: intent-driven`
then selects the native flow from proposal through specs and design to ADR and
tasks. Apply the project's copy of the external schema under its setup authority.
Use the native ADR artifact at `openspec/changes/<change>/adr.md` and reconcile
upstream instructions about repository ADR writes with the integrated delivery
policy. Read existing ADRs for design context. During planning, write inside the
change directory and include the manifest in native validation, the planning
inventory, the charter packet and the freeze. Required interactive proposal
rules such as `Must use grill-me skill` require an attended draft. Finish that
step with the operator before resuming the applicable validation and approval.
Use the policy-bound [inventory commands](#read-only-inventory-and-integrated-parent)
to verify the draft and the frozen approval inventory.

Record a durable decision when it sets a long-lived boundary, dependency,
interface or significant quality trade-off that affects later changes. Give
one decision its own ADR. Pick a form that fits the reader's needs.

- MADR-minimal records the context, chosen option and consequences. Include
  the alternatives and trade-offs that explain the choice.
- Nygard orders the context, decision and consequences after the status.
  Include the relevant forces and favorable and unfavorable outcomes.
- A Y-statement puts the situation and constraint first, then states the
  option chosen, the alternative declined, the benefit and the trade-off.

Apply three checks before recommending acceptance.

1. Establish why the decision is durable and who or what it affects.
2. Show that the decision follows from the forces and alternatives. Read
   the in-force ADRs and explain any proposed departure.
3. Make the consequences testable. Identify a verification signal or
   counterexample and verify custody, including each supersession link.

Keep the native review summary and in-force ADR list in the manifest. Stage
each durable decision as a complete record in a fenced `adr` block.

````markdown
~~~adr
# Use the existing catalog store

Status: proposed
Date: YYYY-MM-DD
Supersedes: ADR-0003

## Context

Catalog reads must survive application restarts.

## Decision

Use the existing catalog store. A second store would require data reconciliation.

## Consequences

The reader shares the store's availability budget. Verify recovery after a restart.
~~~
````

Omit the `Supersedes:` header for a new decision. Its comma-separated references
use `ADR-NNNN` or exact `adr/NNNN-<slug>.md` paths. Keep Status, Date and
Supersedes directly below the title and use a longer outer fence for a decision
that contains a fenced example. When there are zero durable decisions, use
the native manifest line `- None - no major durable architectural decisions were introduced.`
in the new-decisions section.

After freeze and approval, use the execution grant to add a lowercase
`adr/NNNN-<slug>.md` for each approved decision. Allocate consecutive numbers
from the highest number in the baseline. Copy the block content exactly except
for an optional matching numeric title prefix, the acceptance status
(`accepted` or `accepted, supersedes ADR-NNNN`) and the ISO date. Accepted
records retain their bytes. Supersede one by adding a new record that names it.
The in-force set consists of accepted records without an incoming supersession
link. At finish, reconcile all frozen blocks and numbered outputs one-to-one
against the approved base. An empty manifest requires an empty materialization set.

### C4 views with Mermaid

Choose the view based on the reader's question. A context view shows the
people and external systems at the boundary. A container view shows running
applications and data stores and their communications. A component view
explains the responsibilities inside one container when that detail matters.
Use a regular Mermaid flowchart with stable node IDs, labeled boxes,
system boundaries as subgraphs and directed, verb-labeled dependencies.
Keep each diagram at one level and add a sentence about its scope.

```mermaid
flowchart LR
    reader["Catalog reader (person)"]
    subgraph catalog["Catalog system"]
        api["Catalog API (application)"]
        data["Catalog store (data store)"]
        api -->|Reads catalog records| data
    end
    reader -->|Requests catalog entries| api
```

ADR and C4 guidance adapts ideas from Intent-Driven Development Skills
(copyright 2026, MIT). See the [upstream skills and license](https://github.com/intent-driven-dev/skills/blob/main/LICENSE)
and [MADR](https://adr.github.io/madr/). Keep formatting choices in the
adopting project's documentation or the active conversation. Installed skill
files and preferences remain read-only during delivery.

### State projection and counterexample replay

Choose the reader and the question first. Project only the state they can
observe or must act on, such as a reservation holder, its expiry and whether
another request can proceed. Describe the starting state, triggering event,
permitted transition, and observable result. Use a short trace table with
columns for event, previous state, next state and invariant when ordering,
concurrency, retries or recovery matter.

For a counterexample, record the initial state, ordered inputs and the first
step that violates the invariant. Reduce it to the shortest revealing trace.
Replay that trace with a deterministic fixture at the normal program entry
point, assert the reader-visible result, and check the successful path as
well. Use the project's available test stack. The guidance requires no
special verifier, Java, TLC or network-downloading runtime setup.
