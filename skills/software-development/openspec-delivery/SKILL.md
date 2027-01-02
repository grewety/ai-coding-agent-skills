---
name: openspec-delivery
description: Automate setup, execution and closeout of OpenSpec changes.
version: 1.34.2
overridable_categories: [planning-conventions, testing, comments, logging, verification-commands, domain-style]
author: Raphael (forgegod), Hermes Agent
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [OpenSpec, Git, Review, Evidence]
    related_skills: [openspec-next, git-commit-message, capability-wireframes, autonomous-implementation-review]
---

# OpenSpec Delivery

Run `node scripts/delivery-cli.mjs policy-context --change <id> --phase planning --json` from the repository root using the installed script path. [Inspect review limits](references/delivery-policy.md#inspect-review-limits) before budgeting. This read-only command grants no authority.

Use `scripts/detect-agents.mjs` to inspect hosts and `scripts/setup.mjs` for exact external previews and separately confirmed writes. Pilots require independent qualification and run authority. CLI and MCP harnesses use clean standalone detached clones at the committed SHA. Read `workspace.md` for `--openspec-store`.

For schema 4 Claude failover, check free token capacity and independent USD exposure. Preserve the private ledger and replay evidence.

For a pinned second opinion, budget two reviewer invocations per packet. Require both sealed decisions before accepting the candidate.

Preserve a reviewed committed candidate and truthful post-merge evidence for one change.
The project explicitly selects this workflow. Installing OpenSpec or this package never selects it.
This Driver procedure provides no scheduler, lock, approval service or GitHub client.
Read [integrated low-touch delivery](references/delivery-policy.md#integrated-low-touch-delivery) for the
prospective planning, result review, paid authority, local harness and finish
contracts. Exact approval, bounded local execution and protected finish remain
separate operator decisions.

For Codex Auto-review under adopting integrated policy, use the standalone Node
command after preparing and checking the sealed export offline. Set
`review_cli` to the absolute packaged `scripts/review-candidate.mjs` path, and
substitute the absolute artifact paths. This invokes the paid candidate review under the retained admission.

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

For a separately authorized worktree review on Windows or Linux, set
`worktree_review_cli` to the reviewer package's `scripts/review-direct-worktree.mjs`.
Use the full revisions and choose a different model family from the implementer.
The `autonomous-implementation-review` skill documents client authentication,
the sandbox prerequisite and evidence boundaries.

```text
node "$worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model claude-opus-5-5 --prompt-file PROMPT
```

For an authorized single-change archive after integrated verification, use
`node "$delivery_cli" archive-change --input ARCHIVE_INPUT`. Supply the
canonical `repo`, full `change` name and clean committed `base` (current HEAD).
Provide the pre-promotion `promotionBase` when preimages must be checked.
The helper chooses whether to skip promotion, stamps new current specs and
runs both strict validators. See [protected archive](references/integration.md#single-change-archive).

Replay the sealed result offline before candidate readback. Follow
[the operator workflow](references/operator-workflow.md#launch-independent-review)
for approach review and authority.
The installed client and effective settings must match the independently retained host pin.
Use the local capture, seal and offline readback interfaces for byte-preserving
gate, readback and review evidence. [Evidence retention](references/integration.md#lossless-evidence-retention).
Use `scripts/delivery-cli.mjs records-paths` to select standalone config,
per-change state and cache paths. `scripts/gate-capture.mjs` can create the
detached gate snapshot in cache and seal its evidence in state. See
[records and scratch retention](references/integration.md#records-and-scratch-retention).

## When to Use

- Require explicit project adoption. Installation transfers no records.
- An operator authorizes bounded specification, implementation, review,
  documentation or recovery. A planning-only request ends at
  proposal/spec/design/tasks plus a bounded issue write only when the project's
  explicitly selected proposal policy includes it.
- For a short proposal, `/goal draft` or an immediate approval-card reply,
  use [the operator workflow](references/operator-workflow.md). If the verified
  integrated parent explicitly selects `propose-to-freeze`, run its packaged
  planning assessment and plan-only freeze readback before displaying a card.
  Under the inherited policy or a draft-only restriction, stop at the
  uncommitted draft after applicable review. An approval reply uses the
  original retained display; dispatch still requires the separate local grant.
- Keep one task tracker. Draft without an issue. Verify it before plan approval.

Repo-local companions may specialize only the categories above. Follow the
[offline specialization contract](references/delivery-policy.md#skill-specialization) for
frontmatter and confined paths. Guidance grants no authority.

## Prerequisites

- Node 22+ and Git for the packaged read-only `scripts/change-guard.mjs` helper.
  Install the complete package: both Git helpers require `scripts/git-environment.mjs`.
  Read [Git environment](references/workspace.md#git-environment) for the child
  allowlist, trusted configuration selectors and native-platform acceptance limits.
- Before setup or an update, apply the [router and store prerequisites](references/planning.md#router-and-store-prerequisites).
  Stop on prompts, broken bindings or unverified global changes. Force requires explicit Operator Decision Card approval.
- Explicit project policy naming target, required gates, evidence retention and
  source/deployment completion boundaries.
- For a documentation or review record: a real issue or pull request with explicit
  authority. A project may include one issue in an authorized new proposal;
  installation alone never grants that authority. Offline work leaves the link
  pending and the proposal unready for approval. Never invent remote state. Follow
  [references/operator-workflow.md](references/operator-workflow.md#documentation-issue): one risk-focused issue, no task
  list. The full OpenSpec change name is the identity; reuse it exactly.

## Authority and writers

The Driver owns planning, source, tests, documentation, Git and task progress in
its isolated worktree. Independent Reviewers are fresh, read-only and separate.
An explicitly selected exclusive runtime may use a qualified sub-worker; it
retains its existing qualification and settlement requirements. Earlier frozen
plans keep their original role and authority bindings.
The stock OpenSpec apply action normally updates tasks: mediate that behavior in
its handoff so it cannot compete with the designated writer. A checked task means
implementation progress, not merge, deployment or acceptance.

Use operator-serialized starts and handoffs per change. Assignees, comments and
refs detect observed conflicts; they are not a lock. Missing authority or an
unknown write outcome blocks the mutation. A selection snapshot never grants
permission for a later action.

When project policy explicitly adopts the short-invocation contract below, sending
an execution invocation authorizes its bounded local operations, including
autonomous local commits through `git-commit-message`: preview exact batches and
continue without another confirmation. Operator restrictions override defaults,
including natural-language restrictions such as `inspect only`, `no commits`,
`group 1 only`, or `keep the worktree`. A missing policy is not implied consent:
present the bounded contract once for adoption, not a command-by-command quiz.
Exact Goal Contract or plan approval, risk acceptance, remote publication and
host permission checks remain separate from local authority. Never infer
approval from `next`.

Before freeze or execution, apply
[references/delivery-policy.md](references/delivery-policy.md): verify the
integrated plan parent, derive policy only from its contributor contracts, and
check declared contributor-contract paths and independent goal alignment, without
a separate approval checkpoint for in-scope edits. Retain exact planning identity. Verified
pre-adoption legacy plans defer only those integrity guards until refreeze.
Pre-execution review and continuous-goal continuation require explicit selection
at that parent and the available orchestration package. Otherwise preserve
single-group behavior and existing approval; later policy edits cannot widen it.
Working-tree and committed unintegrated contract changes remain inert for their
own change through integration, including authority, review, commits and continuation.
The [delivery runtime](references/guard.md#delivery-runtime) supplies policy, preflight,
workspace, decision, status, handover and finish-readiness commands. Use the
verified integrated parent to select Goal-First for eligible reversible local
work when it explicitly opts in. Use Task-Guided for prescribed methods, ordered
dependencies, staged authority or an absent opt-in. Preserve frozen approvals.
Both paths require matching approval and separate bounded local execution authority.

## Parallel specification and documentation

Read [planning and issue rules](references/planning.md#parallel-specification-and-documentation)
before naming, scaffolding or documenting a change. Apply [task authoring](references/delivery-policy.md#minimum-outcome-task-authoring).
Use separate checkouts and reconcile changes to the same capability spec before merge.
GitHub issues and pull requests are documentation and review records. Issue writes
require explicit authority. Keep progress in native `tasks.md`.

## Short invocation

Use client syntax under the same project authority:

| Host | Local delivery | Protected finish |
| --- | --- | --- |
| Codex | `$openspec-delivery pin-note` | `$openspec-delivery finish pin-note` |
| Hermes or direct Claude Code skill | `/openspec-delivery pin-note` | `/openspec-delivery finish pin-note` |
| Claude Code with the marketplace plugin enabled | `/openspec-development:openspec-delivery pin-note` | `/openspec-development:openspec-delivery finish pin-note` |

Hermes/direct verbs:

```text
/openspec-delivery <name>
/openspec-delivery prepare <name>
/openspec-delivery finish <name>
/openspec-delivery document <name>
/openspec-delivery sync-skills <name>
```

`<name>` may be the full name or an unambiguous short slug. With no name, or
`next`, reuse only verified current-change context; otherwise select through
`openspec-next`. A longer prompt is not required. Never request a ULID or worktree path from the operator. Load [references/operator-workflow.md](references/operator-workflow.md#continuation-from-repository-truth).

- Default / `next`: deliver the single approved Goal-First outcome or resume the
  next unfinished task group in approved Task-Guided delivery. Create/reuse its isolated checkout,
  bootstrap, implement, verify, independently review, record native progress,
  and preview authorized local commits. Task-Guided stops after one group by
  default; selected continuous-goal policy rechecks eligibility and authority for
  consecutive groups until its declared stop.
  Local execution does not authorize push, a pull request, merge, issue closure or retirement.
  Recover an already integrated change from
  actual readbacks under held finish authority.
- `prepare`: workspace setup/bootstrap only. No implementation, commits or remote
  writes. For a new proposal the project's selected proposal policy can invoke
  this recipe internally after naming and before upstream scaffolding.
- `finish`: explicitly authorizes this change's branch publication, implementation
  and record-only closure PRs through the protected route, integrated gates,
  factual receipt/archive commits, issue closure when acceptance is satisfied,
  and removal of clean dedicated worktrees. No direct target push, bypass,
  force-push, release, branch deletion or next change. Require exact candidate acceptance and current-spec
  promotion through `finish-readiness` first; do not implement missing groups under `finish`.
  Use [protected finish checkpoints](references/integration.md#protected-finish-checkpoints) to watch
  required checks within a deadline and resume the same exact PR after a
  contextual `continue`. Reconcile every proven registration after closure.
- `sync-skills`: identify the immutable release source, client or profile and
  desired packages. Use the separately authorized operator-controlled update
  route in [protected finish checkpoints](references/integration.md#protected-finish-checkpoints).
  The packaged helper only assesses the offer and retained verification.
- `document`: load `references/operator-workflow.md#documentation-issue`, create/reuse one issue, read it back,
  bind its verified URL, then stop. No implementation, commits or PR. Reuse
  does not authorize rewriting an existing issue. No second task list.

Narrow scope with `group 1`, `no commits`, or
`keep the worktree`. Persist no permission flag in task frontmatter. Earlier
restrictions continue until explicitly lifted; a bare `next` never cancels them.

## Procedure

Follow the [Driver workflow](references/procedure.md#procedure) for every invocation.
Check recovery and authority before work. Verify original settlement for exclusive workers,
freeze a clean candidate, run exact gates and obtain independent review. Stop on missing evidence.
Apply the [pitfalls](references/procedure.md#pitfalls) and [local checks](references/procedure.md#local-development)
before delivery. For release checks, use the [Hermes scan procedure](references/procedure.md#hermes-release-scan-disposition).

## Verification

The exported readiness and protected finish functions accept optional
`mergeRiskInput` for an [advisory PR summary](references/integration.md#advisory-merge-risk).
Supplied observations never replace evidence or authorize publication.

Report the actual candidate/plan digest, independent review and executed gate
references. After authorized integration, report verified target SHA, post-merge
receipt/archive, the receipt file's SHA-256 and closure readbacks separately. A
local `ok: true` means only that the helper's structural checks passed; incomplete
or unperformed remote steps remain explicitly pending. Stop at the operator's
authorized boundary.

Parent-selected charter-v1 convergence uses the bounded operator procedure in `autonomous-implementation-review/references/worker-handoff.md`; strict review remains the fallback and readiness grants no freeze, approval, execution or remote writes.

For stalled phases, inspect the [operator recovery procedure](references/operator-recovery.md).
Keep assessment, cycle increases, Low dispositions and publication authority separate.

## Next-step hints

Only at a completed milestone, offer one advisory line with 1–2 skill names and why each fits. Skip Q&A, code reading and debugging.
Never auto-invoke a skill or infer Git, GitHub, spend or dispatch authority from a hint.
- After proposal or spec approval, suggest `openspec-next` to resolve scope or `openspec-delivery` to implement a named change.
- After implementation and local gates pass, suggest `autonomous-implementation-review` for independent review.
- After verified wiki-coordinated closeout, suggest `wiki-delivery-sync` to record shipment with `brief-ship`.
