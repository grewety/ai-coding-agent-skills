---
name: autonomous-implementation-review
description: Implement changes with an independent review loop.
version: 0.38.1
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

Use [portable core](references/portable-core.md) without Hermes or Herdr.
Integrated-parent charter-v1 readiness grants no freeze, approval, execution or remote writes.

## Optional worker runtime and reviewer

Bind roles with `scripts/detect-agents.mjs` and `scripts/setup.mjs`.
[Worker runtime](references/run-implementer.md#worker-runtime) and [Direct-CLI review](references/review-candidate.md)
require qualification and inference authority. Codex Auto-review uses retained admission:

```text
node "$review_cli" --mode candidate --request REQUEST --expect EXPECT --export EXPORT --host-config HOST --admission ADMISSION --output OUTPUT
```

Authorized Windows/Linux [worktree review](references/review-candidate.md#read-only-worktree-review) (`worktree_review_cli=scripts/review-direct-worktree.mjs`):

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

- Read contract, change, code, status, gates and authority. A planning-only request stops after proposal/spec/design/tasks.
- Driver owns source, tests, docs, Git and `tasks.md` in its isolated worktree; Independent Reviewer is fresh, read-only and separate. Earlier frozen plans keep their role bindings.
- Exclusive runtime requires a pinned, qualified `codex` or `agy` binding ([Runtime contract](references/run-implementer.md)).
- Terminal execution requires a qualified terminal adapter (`hermes`, `claude-code`, `codex`, `grok-build`); see `references/terminal-adapters.md#openspec`.
- Enforce session, provider and model independence. Sub-workers must not edit `tasks.md`. No implicit consent, `delegate_task`, subagent, or multiplexer fallback.
- Use model keys as session selectors; preserve global config, isolate writers, use finite budgets, no secrets or destructive tasks. Compare installed version once; update profiles separately.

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

Reuse evidence. Stop discovery once authority, ownership and gates resolve.

## Procedure

1. Reconcile the isolated checkout via `openspec-delivery`; keep one writer.
2. Check integrated-parent authorization and matching local grant before edits. With no sub-worker, Driver writes source. Exclusive runtime runs pinned `scripts/run-implementer.mjs` with sealed assignment, grant and bounds; terminal execution prepares Hermes profile if used, binds `resolveRoleConfiguration`, uses `preparePromptTransport`, and launches via `superviseWorkerLaunch` + `createAttempt` with scope, gates and budget. Require test evidence.
3. For exclusive runtime, verify original sealed settlement and exact-path output before gates; use the runtime recovery contract. For terminal execution, use `readHandoff` and `exposeOperatorInteraction` for the waiting session (Herdr fallback, one `--resume-from` on `inconclusive`). Apply turn-cap recovery below; stop on other incomplete outcomes within retained authority.
4. Freeze the clean committed candidate via `openspec-delivery`. Dispatch a fresh read-only reviewer via the qualified terminal adapter with base/digest, paths/diff, acceptance, gate evidence and implementation report.
5. Apply `references/portable-core.md` review criteria: require actionable findings or literal `Verdict: No findings` with empty findings and empty coverage limitations.
6. Reproduce findings and apply confirmed fixes under the original contract; changed content needs renewed gates and review (cap 8 cycles, 2 for legacy frozen work).
7. Delivery owns publication/completion; commits use `git-commit-message`. Push/PR/merge need separate authority and remote-ref readback.
8. Continue only unfinished work in the named task group; stop after that group or a blocker.

## Executor turn-cap recovery

`Iteration budget exhausted` is incomplete. The worker stops; it never self-continues or
switches role.
The Driver decides via delivery's `workerContinuationDecision`
before every cap handoff: once per native task in the existing checkout.
Never split, relabel or change sessions to reset it; a second cap stops.
Preserve identity, budget, review and native-input gates; follow
`references/portable-core.md`. Legacy handoff approvals still apply.

## Pitfalls and verification

- Preserve conflicting checkout changes. Require exact gates and review.
- Use targeted `node --test tests/<affected>.test.mjs`, small `apply_patch` edits
  and bounded output. Run the full suite on the exact candidate.
