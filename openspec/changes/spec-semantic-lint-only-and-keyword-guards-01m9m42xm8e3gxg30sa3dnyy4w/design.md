---
metadata_version: 1
artifact: design
change: spec-semantic-lint-only-and-keyword-guards-01m9m42xm8e3gxg30sa3dnyy4w
---

## Semantic lint

Reuse the existing requirement and scenario boundaries. When the base
requirement statement uses just one of `SHALL` and `MUST`, reject an
introduction of the other keyword into that statement. Count standalone
`only` case-insensitively in the requirement statement and independently in
each scenario whose name matches. Both checks read prose outside comments
and inline code spans.

For intentional reductions, accept an exact `<!-- drop-only: Name -->`
comment within the modified requirement, using the affected requirement or
scenario name. Diagnostics include the delta path, requirement, and affected
scenario when applicable. Only an explicit `formatting: false` disables the new
checks, preserving historical archive replays.

## Regression fixtures

Exercise both normative keyword directions, independently scoped `only`
reductions, named annotations, and the explicit formatting opt-out. Pin
non-boolean falsy formatting options and assert the callback range and bound
`file` parameter for the class-field ASI case.
