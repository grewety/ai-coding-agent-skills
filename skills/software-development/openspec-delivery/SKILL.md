---
name: openspec-delivery
description: Automate setup, execution and closeout of OpenSpec changes.
version: 1.24.20
author: Raphael (forgegod), Hermes Agent
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [OpenSpec, Git, Review, Evidence]
    related_skills: [openspec-next, git-commit-message, capability-wireframes, autonomous-implementation-review]
---

# OpenSpec Delivery

Use `scripts/detect-agents.mjs` for read-only host observations and `scripts/setup.mjs` for exact external previews and separately confirmed writes. Explicit pilot bindings require independent qualification and run authority. A candidate CLI or MCP harness uses a clean standalone detached clone at the committed SHA.

Preserve a reviewed committed candidate and truthful post-merge evidence for one
OpenSpec change in a project that explicitly selects this workflow. This is a
Driver procedure, not a scheduler, distributed lock, approval service or
GitHub API client, and installing OpenSpec or this package never selects it.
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

## Operating boundaries

Before acting, read the [complete procedure and authority rules](references/operator-workflow.md#delivery-procedure-and-authority)
and [resolve the current change](references/operator-workflow.md#continuation-from-repository-truth).
Follow the project's contributor contracts. Operator restrictions override
defaults. Stop on ambiguous ownership, missing evidence or changed authority.

- `/openspec-delivery prepare <name>` covers workspace setup and bootstrap only.
  Check the [Git environment](references/workspace.md#git-environment).
- `/openspec-delivery <name>` requires exact plan approval and a separate local
  grant. Deliver the approved Goal-First outcome or the next unfinished task group.
  Use single-group unless the integrated parent selects continuous-goal.
  Preview autonomous local commits when authorized. Local delivery does not authorize push, a pull request, merge, issue closure or retirement.
- `/openspec-delivery finish <name>` requires separate authority, independent
  review of the exact candidate and verified finish readiness. Follow
  [protected finish](references/integration.md#protected-finish-checkpoints)
  and retain [lossless evidence](references/integration.md#lossless-evidence-retention).
  Never update a shared installed skill during delivery.

The Driver alone writes Git and native `tasks.md`. Follow
[minimum outcome authoring](references/delivery-policy.md#minimum-outcome-task-authoring).
A planning-only request ends at proposal/spec/design/tasks plus a bounded issue write only when the project's explicitly selected proposal policy includes it.

GitHub issues and pull requests are documentation and review records.
Proposal-time issue creation or reuse requires both explicit project adoption
and an operator-authorized proposal that includes the bounded issue write.
Otherwise use the separately authorized `document <name>` invocation.
PR creation and later issue updates need separate authority.
For metadata-enabled projects bind the verified issue URL before approval.
For every route, installation alone never grants that authority.

Match the installed client and settings to the retained host pin. Follow
[review admission](references/operator-workflow.md#launch-independent-review)
and replay the sealed result offline before candidate readback.
Use `scripts/delivery-cli.mjs records-paths` to locate config, state and cache.
Use `scripts/gate-capture.mjs` for detached snapshots and sealed evidence.
Follow [records retention](references/integration.md#records-and-scratch-retention).
