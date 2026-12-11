---
name: autonomous-implementation-review
description: Implement changes with an independent review loop.
version: 0.38.10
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

Use [portable core](references/worker-handoff.md) without Hermes or Herdr.
Charter-v1 readiness grants no freeze, approval, execution or remote writes.

## Optional worker runtime and reviewer

Use `scripts/detect-agents.mjs` and `scripts/setup.mjs` to bind roles.
[Worker runtime](references/terminal-adapters.md#worker-runtime) and [Direct-CLI review](references/worker-handoff.md#direct-cli-candidate-and-approach-review)
require qualification and inference authority. Codex Auto-review uses retained admission:

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

Authorized [Windows/Linux worktree review](references/worker-handoff.md#read-only-worktree-review) (`worktree_review_cli=scripts/review-direct-worktree.mjs`):

```text
node "$worktree_review_cli" --repo WORKTREE --base BASE_SHA --head HEAD_SHA --implementer-family openai --client claude --model claude-opus-5-5 --prompt-file PROMPT
```

## Legacy host execution

`replacementReadiness` is satisfied. `resolveLegacyRouteRequest` stops
[`code-tab-phase-roles`](references/terminal-adapters.md#claude-code-roles) and `herdr-pane-dispatch` with `status: "retired-route"`,
without fallback or `.claude/agents` edits. `HERDR_ENV` selects no role transport;
[Herdr](references/terminal-adapters.md#herdr) and `references/terminal-adapters.md#lifecycle-watch`
govern only the Herdr interaction fallback.

Legacy bindings: Dispatch failed prerequisites to a fresh implementer session;
the orchestrator does not edit worker code; the orchestrator alone decides continuation.

## Preconditions and roles

- Read the contract, change, checkout, gates and authority. A planning-only request stops after proposal/spec/design/tasks.
- Driver owns source, tests, docs, Git and `tasks.md` in its isolated worktree; Independent Reviewer is fresh, read-only and separate. Earlier frozen plans keep their role bindings.
- Exclusive runtime requires a pinned, qualified `codex` or `agy` binding ([Runtime contract](references/terminal-adapters.md#packaged-implementer-command)).
- Terminal execution requires a qualified terminal adapter (`hermes`, `claude-code`, `codex`, `grok-build`); see `references/terminal-adapters.md#openspec`.
- Enforce session, provider and model independence. Sub-workers must not edit `tasks.md`. No implicit consent, `delegate_task`, subagent, or multiplexer fallback.
- Use model keys as session selectors. Follow [session preconditions](references/worker-handoff.md#session-preconditions).

## Goal and repository truth

Under short-invocation policy, `/openspec-next` or `/openspec-delivery <name>`
selects one approved group. Local setup/commits exclude push/PR/merge; restrictions win.

Optional persisted-goal launch (display grants no authority):

```text
/goal draft /openspec-delivery <name>
```

`/goal draft` starts execution; inspect `/goal show`. Resume from repository truth.

Use `/goal`, not `/loop`. The operator controls `/subgoal` and pause/resume.
For compression run `/goal pause`, `/compress here 2`, `/context`, `/goal resume`.

## Procedure

1. Reconcile the isolated checkout via `openspec-delivery`; keep one writer. Stop discovery once context is bound. Reuse verified evidence.
2. Check installed version against source and verify integrated-parent authority before edits. Driver writes source unless a sub-worker is assigned; follow [worker launch and settlement](references/worker-handoff.md#worker-launch-and-settlement).
3. Verify sealed settlement and exact-path output before gates. On waiting sessions use `readHandoff` and `exposeOperatorInteraction` (Herdr fallback, one `--resume-from` on `inconclusive`). Apply turn-cap recovery below.
4. Freeze the committed candidate via `openspec-delivery`; send review packet and gate evidence to a fresh read-only reviewer.
5. Apply `references/worker-handoff.md` criteria: require actionable findings or literal `Verdict: No findings` with empty findings and empty coverage limitations.
6. Reproduce and fix confirmed findings under the original contract; rerun gates and review (cap 8 cycles, 2 for legacy frozen work).
7. Delivery owns publication. Use `git-commit-message` and verify separate push/PR/merge authority and remote refs.
8. Stop at the task-group boundary or a blocker.

## Executor turn-cap recovery

`Iteration budget exhausted` stops the worker; it never self-continues or switches role. Only the Driver authorizes continuation.
The Driver decides via delivery's `workerContinuationDecision`
before every cap handoff: once per native task in the existing checkout.
Never split, relabel or change sessions to reset it; a second cap stops.
Preserve identity, budget, review and native-input gates; follow
`references/worker-handoff.md`. Legacy handoff approvals still apply.

## Pitfalls and verification

- Preserve conflicting checkout changes. Run targeted tests, then run the full suite and review the exact candidate.
