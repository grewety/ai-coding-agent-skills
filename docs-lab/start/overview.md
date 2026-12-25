# How delivery works

Give an agent one bounded outcome, keep progress in OpenSpec and check the exact revision before sharing it.

## Four bundles and nine skills

| Choose this bundle | When you need | Skills |
| --- | --- | --- |
| openspec-development | One change in one repository | openspec-delivery, openspec-next, git-commit-message, capability-wireframes |
| autonomous-orchestration | An independent review alongside development | autonomous-implementation-review |
| delivery-operations | A vault and coordinated Drivers | release-train-supervisor, wiki-delivery-sync |
| intent-driven-testing | Executable examples or short test cycles | openspec-spec-as-source, test-driven-development |

Start with the smallest set your project adopts. The [skill inventory](../reference/skills.md) gives inputs and outputs for each package.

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

## Follow one revision

The Operator agrees on scope. The Driver drafts a plan and obtains the required planning review and approval. A bounded local grant lets the Driver implement and run checks. Review findings return to the Driver. Publication needs separate authorization.

```mermaid
flowchart TD
  A[Brief] --> B[Propose and review plan]
  B --> C[Approve and grant local work]
  C --> D[Apply and run gates]
  D --> E[Independent review]
  E -->|Findings| D
  E -->|Accepted| F[Authorize finish]
  F --> G[Integrate and verify]
  G --> H[Promote specs and archive]
```

For a working example, [prepare your host](environment-preparation.md) and try the [quickstart](quickstart.md).
