---
metadata_version: 1
artifact: design
change: workflow-guard-grouped-negation-and-cancelled-override-fixtures-01m9hv03fd3z6tq23vrjszzm60
---

## Condition scanning

Scan status calls, dependency result references, quoted literals, and grouping
tokens in one pass. Each parenthesized group inherits the surrounding polarity
and flips it when preceded by an odd number of unary negations. A closing
parenthesis restores the surrounding polarity. Treat doubled apostrophes as
part of the quoted literal, so text inside it cannot supply a status call
or alter grouping.

For downstream checks, positive `always()` and `failure()`, or negated
`cancelled()`, can qualify as skip-safe guards. A negated `failure()`
supplies no qualifying guard, so `!(cancelled() || failure())` qualifies
through its negated `cancelled()`. Any actual `success()` call disqualifies
the condition. Keep the existing dependency result checks and standalone
status opt-ins. The scanner tracks polarity and leaves evaluation of compound
conditions to GitHub Actions.

Any actual status call on an intermediate job can suppress implicit
`success()`, regardless of polarity. Keep that propagation rule so
`cancelled() || github.event_name == 'push'` can surface a downstream job
that relies on implicit success.
