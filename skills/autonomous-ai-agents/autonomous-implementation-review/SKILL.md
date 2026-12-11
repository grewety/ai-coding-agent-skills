---
name: autonomous-implementation-review
description: Implement changes with an independent review loop.
version: 0.38.11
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

[Portable core](references/worker-handoff.md) needs neither Hermes nor Herdr.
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

Legacy prerequisite failures go to a fresh implementer.
The orchestrator alone decides continuation and never edits worker code.

## Preconditions and roles

- Read contract, change, checkout, gates and authority. Planning-only stops after proposal/spec/design/tasks.
- The isolated Driver owns source, tests, docs, Git and `tasks.md`. The Reviewer is fresh, read-only and separate. Preserve earlier frozen role bindings.
- Exclusive runtime needs a pinned, qualified [`codex` or `agy` binding](references/terminal-adapters.md#packaged-implementer-command).
- Terminal execution needs a qualified adapter (`hermes`, `claude-code`, `codex`, `grok-build`). See `references/terminal-adapters.md#openspec`.
- Enforce session, provider and model independence. Sub-workers must not edit `tasks.md`. No implicit consent, `delegate_task`, subagent, or multiplexer fallback.
- Select sessions by model key under [session preconditions](references/worker-handoff.md#session-preconditions).

## Goal and repository truth

Under short-invocation policy, `/openspec-next` or `/openspec-delivery <name>`
selects one approved group for local setup and commits, subject to restrictions. Push/PR/merge need separate authority.

Optional persisted-goal launch (display grants no authority):

```text
/goal draft /openspec-delivery <name>
```

`/goal draft` starts execution. Inspect `/goal show`. Resume from repository truth.

Use `/goal`, not `/loop`. The operator controls `/subgoal` and pause/resume.
For compression run `/goal pause`, `/compress here 2`, `/context`, `/goal resume`.

## Procedure

1. Reconcile the isolated checkout via `openspec-delivery`. Keep one writer. Reuse verified evidence. Stop discovery once bound.
2. Before edits, check installed version against source and verify integrated-parent authority. The Driver edits unless a sub-worker is assigned. Follow [launch and settlement](references/worker-handoff.md#worker-launch-and-settlement).
3. Before gates, verify sealed settlement and exact-path output. On waits use `readHandoff` and `exposeOperatorInteraction` (Herdr fallback, one `--resume-from` on `inconclusive`).
4. Freeze the committed candidate via `openspec-delivery`. Send its packet and gate evidence to the Reviewer.
5. Follow `references/worker-handoff.md`. Require actionable findings or literal `Verdict: No findings` with empty findings and coverage limitations.
6. Reproduce and fix confirmed findings under the original contract. Rerun gates and review (cap 8 cycles, 2 for frozen legacy work).
7. Delivery publishes. Use `git-commit-message`. Verify separate push/PR/merge authority and remote refs.
8. Stop at group boundary or blocker.

## Executor turn-cap recovery

`Iteration budget exhausted` stops the worker. It never self-continues or switches role.
Only the Driver decides each cap handoff via delivery's `workerContinuationDecision`.
Allow one continuation per native task in the existing checkout. A second cap stops. Never reset by splitting, relabeling or switching sessions.
Keep identity, budget, review, native-input gates and legacy approvals under `references/worker-handoff.md`.

## Verification

Preserve conflicting changes. Run targeted tests, the full suite and exact candidate review.
