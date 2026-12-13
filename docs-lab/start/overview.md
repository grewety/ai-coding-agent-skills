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
