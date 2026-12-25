# Onboarding contracts

Follow the [autonomous workflow guide](autonomous-workflow-guide.md) for multi-change coordination. Keep the following ownership boundaries intact across all entry points.

## Try acme-notes

Follow the [first project walkthrough](../docs-lab/start/quickstart.md) in order.

Use the [host setup prompt](../docs-lab/start/environment-preparation.md#host-setup-prompt), [private note example](../docs-lab/multi-repo/delivery-wiki-and-skills.md#private-vault-example) and [terminal qualification prompts](../docs-lab/customize/reviewer-and-worker-backends.md).

## Stage to skill

| Stage | Skill | When / Why |
| --- | --- | --- |
| Returning to a vault | `release-train-supervisor next [<project>]` | Inspect live lanes and blockers without starting work. |
| Backlog review | `release-train-supervisor revisit [<project>]` | Start with read-only `brief-audit` and `wave-plan`. Apply only numbered approvals with `brief-drop`, `brief-move` or `brief-reprioritize`. Stop without dispatch. |
| Intake | `wiki-delivery-sync` | Draft a brief in Later or promote a reviewed candidate to Next. |
| UI design | `capability-wireframes` | Agree on human-facing screens before implementation. |
| Planning | `openspec-explore` or `openspec-propose` | Clarify uncertainty or draft a defined change. |
| Ready queue | `release-train-supervisor` | Coordinate one manual wave. Request a bounded `wave-train <project>` only for parallel briefs in one project other than `wiki`. |
| Approved change | `openspec-next` or `openspec-delivery` | Resolve the next stage or implement a named change under its grant. |
| Review and closeout | `autonomous-implementation-review` or `wiki-delivery-sync` | Get independent review or record verified shipment with `brief-ship`. |

- Offer a hint only at a completed milestone. Skip general Q&A, code reading and debugging.
- Keep it to one line with 1–2 options. Name each skill and explain why it fits.
- Hints are advisory only. Never auto-invoke a skill or infer Git, GitHub, spend or dispatch authority.

## What goes where

| Layer | What it holds |
| --- | --- |
| Product repository | The product, tests and OpenSpec files. The active change contains its plan and authoritative `tasks.md`. The shipped requirements live in current specs. |
| Operational Delivery Wiki | A separate Git repository of Markdown files, also called a vault. It holds project notes, candidate briefs, coordination and shipped summaries. An ignored `_meta/local.md` binds a wiki project to a local checkout. |
| Local host state | Private configuration, grants, checkpoints and evidence outside both repositories. Cache space holds scratch files and worktrees. Let the delivery tooling resolve the host roots, including XDG paths on POSIX and Local AppData on Windows. |

The wiki records intent and verified shipment. Only the product's native tasks track implementation progress.

| Role | What they do |
| --- | --- |
| Operator | The human who sets the goal, approves scope and grants local execution, review spend or protected publication as applicable. |
| Supervisor | An optional coordinator who admits briefs, assigns Drivers, watches evidence and sequences eligible merges. |
| Driver | Owns one change and its linked worktree. Writes the plan, source and task progress, runs gates and makes authorized Git changes. |
| Independent Reviewer | Uses a fresh read-only session to evaluate the charter or exact candidate and its evidence. Reports findings to the Driver. |

## Before you start

See [execution host checks](../docs-lab/start/environment-preparation.md). For Windows verification checkouts, follow the [Git for Windows long path instructions](../docs-lab/help/troubleshooting.md#git-for-windows-reports-a-path-too-long) to enable `core.longpaths`.

## Stage 1: One repository

Keep [installation](../docs-lab/start/installation.md) separate from repository initialization and workflow adoption.

## Stage 2: Delivery wiki

[Register a product](../docs-lab/multi-repo/delivery-wiki-and-skills.md#register-a-product) only with separate write authority for each root. The [local environment protocol](../skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md) governs the private note and Configuration Overview Report. [Workspace and multiplexer onboarding](../skills/delivery-operations/wiki-delivery-sync/references/workspace-multiplexer-onboarding.md) requires explicit opt-in.

## Stage 3: Optional review

Check [independent review](../docs-lab/guides/independent-review.md). The reviewer must be fresh, read-only and separate from implementation.

## Ship your first change

[Planning and delivery](../docs-lab/guides/planning-and-delivery.md) separates local work from protected publication. Require exact revision evidence at each boundary.

## Glossary

See the [shared glossary](../docs-lab/reference/glossary.md).

## Common mistakes and stops

Use [troubleshooting](../docs-lab/help/troubleshooting.md) before resuming an interrupted change. Preserve private evidence and reconcile the live checkout first.
