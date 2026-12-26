---
name: autonomous-implementation-review
description: Implement changes with an independent review loop.
version: 0.39.0
author: Hermes Agent
license: MIT
platforms: [linux, macos, windows]
metadata:
  hermes:
    tags: [multi-agent, implementation, code-review, worktrees, verification]
    config:
      - key: autonomous_ai_agents.reviewer
        description: Hermes `/model` selector used for the review phase.
        default: grok
        prompt: Reviewer model key
      - key: autonomous_ai_agents.implementer
        description: Hermes `/model` selector used for implementation work.
        default: astra
        prompt: Implementer model key
---

# Autonomous Implementation Review

One authorized change, one task group per worker; no GitHub writes.

## Portable core

Use the [portable core](references/worker-handoff.md) without Hermes or Herdr.
The guide also covers optional cross-family second opinions.
Charter-v1 readiness grants no freeze, approval, execution or remote writes.

## Optional runtime and review

Bind roles with `scripts/detect-agents.mjs` and `scripts/setup.mjs`.
[Worker runtime](references/terminal-adapters.md#worker-runtime) and [Direct-CLI review](references/worker-handoff.md#direct-cli-candidate-and-approach-review)
require qualification and inference authority. Codex Auto-review uses retained admission:

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

For authorized [Windows/Linux worktree review](references/worker-handoff.md#read-only-worktree-review), set `worktree_review_cli=scripts/review-direct-worktree.mjs`.

```text
node "$worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model claude-opus-5-5 --prompt-file PROMPT
```

## Legacy host execution

`replacementReadiness` is satisfied. `resolveLegacyRouteRequest` stops
[`code-tab-phase-roles`](references/terminal-adapters.md#claude-code-roles) and `herdr-pane-dispatch` with `status: "retired-route"`,
without fallback or `.claude/agents` edits. `HERDR_ENV` selects no role transport;
[Herdr](references/terminal-adapters.md#herdr) and `references/terminal-adapters.md#lifecycle-watch`
govern only the Herdr interaction fallback.

Dispatch failed prerequisites to a fresh implementer session.
The orchestrator alone decides continuation. The orchestrator does not edit worker code.

## Preconditions and roles

- Read contract, change, checkout, gates and authority. A planning-only request stops after proposal/spec/design/tasks.
- Follow [session preconditions](references/worker-handoff.md#session-preconditions) for Driver ownership, independent read-only review, runtime pins and model keys. Sub-workers must not edit `tasks.md`.
- Use a qualified terminal adapter per `references/terminal-adapters.md#openspec`.

## Goal and repository truth

Under short-invocation policy, `/openspec-next` or `/openspec-delivery <name>`
selects one approved group for bounded local setup and commits.

Optional launch example (display grants no authority):

```text
/goal draft /openspec-delivery <name>
```

`/goal draft` starts execution. Inspect `/goal show`. Resume from repository truth.

Use `/goal`, not `/loop`. The operator controls `/subgoal` and pause/resume.
For compression run `/goal pause`, `/compress here 2`, `/context`, `/goal resume`.

## Procedure

1. Reconcile the isolated checkout via `openspec-delivery`. Reuse verified evidence. Stop discovery once bound.
2. Before edits, check installed version against source and verify integrated-parent authority. The Driver edits by default. Follow [launch and settlement](references/worker-handoff.md#worker-launch-and-settlement).
3. Before gates, verify sealed settlement and exact-path output. Use `readHandoff` and `exposeOperatorInteraction` on waits (Herdr fallback, one `--resume-from` on `inconclusive`). See [Executor turn-cap recovery](#executor-turn-cap-recovery).
4. Freeze the committed candidate via `openspec-delivery`. Send its packet and gates to the Reviewer.
5. Follow `references/worker-handoff.md`. Require actionable findings or literal `Verdict: No findings` with empty findings and empty coverage limitations.
6. Reproduce and fix confirmed findings within contract. Rerun gates and review (cap 8 cycles, 2 for frozen legacy work).
7. Delivery publishes. Use `git-commit-message`. Verify separate push/PR/merge authority and remote refs.
8. Stop at group boundary or blocker.

## Executor turn-cap recovery

`Iteration budget exhausted` stops the worker. It never self-continues or switches role.
Only the Driver decides each cap handoff via delivery's `workerContinuationDecision`.
Allow one continuation per native task in the existing checkout. A second cap stops. Never reset by splitting, relabeling or switching sessions.
Keep identity, budget, review, native-input gates and legacy approvals under `references/worker-handoff.md`.

## Verification

Preserve conflicting changes. Run targeted tests, the full suite and exact candidate review.

## Next-step hints

Only at a completed milestone, offer one advisory line with 1–2 skill names and why each fits. Skip Q&A, code reading and debugging.
Never auto-invoke a skill or infer Git, GitHub, spend or dispatch authority from a hint.
- After a zero-finding verdict, suggest `git-commit-message` to preview a batch or `openspec-delivery` to check the finish or archive gate.
