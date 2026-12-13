# Glossary

Use these terms to distinguish responsibility, authority and storage.

| Term | Meaning |
| --- | --- |
| Contributed | A reviewed upstream PR waiting in `briefs/contributed/` without occupying a Driver slot or satisfying dependencies |
| External-upstream | Explicit two-root delivery mode that checks the submitted PR, landing and store receipt while upstream maintainers control integration |
| Merge authority | `operator` by default. With `merge_authority: external`, maintainers of `upstream_repository` control integration |
| Operator | Human who sets the goal, grants authority and resolves governance decisions |
| Supervisor | Coordinator that admits work, checks evidence and monitors Drivers |
| Driver | Owner of one isolated change, its Git writes and native task progress |
| Independent Reviewer | Fresh read-only reviewer separate from the author |
| Change Brief | Durable statement of outcome, scope, exclusions and constraints |
| Goal Contract | Verifiable local outcome with invariants, gates, stop conditions and finite budgets |
| Refinery | Optional integration process serializing protected merges per Git origin |
| Wave-Train | Revocable grant for a limited series of supervised waves |
| External Store | Registered Git repository that owns planning material outside the product |
| Pointer Checkout | Product checkout whose OpenSpec configuration selects a shared or dedicated planning store |

## Related decisions

See [ownership in a wave](../guides/release-train-supervision.md) and [storage choices](../multi-repo/stores-and-pointers.md).
