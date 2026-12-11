---
metadata_version: 1
artifact: design
change: workflow-guard-multihop-quoted-literal-and-expression-edge-fixtures-01m9hwye556vkwz43nwz30n8ft
---

## Quoted literals across dependency hops

Use the chain `conditional → a → build → verify → deploy`. The build condition
`contains('success()', 'success')` contains only quoted status text, so the guard
should report zero violations. Swapping in a real `success()` call should surface
violations in both downstream jobs.

## Status token polarity

Reuse the multi-hop bypass fixture and include a matching dependency result
reference in each deploy condition. The scanner treats `failure()` as negated
in `!(failure() == false)` and `cancelled()` as positive in `cancelled() != true`.
Neither token qualifies as a skip-safe guard. The `failure()` call in
`!contains(x, failure())` remains positive because the unary negation targets
the outer function, so the guard accepts that condition with the result check.
These cases describe the scanner's token rules. GitHub Actions evaluates the
complete expression.
