---
metadata_version: 1
artifact: design
change: spec-semantic-lint-w102-r1-scoping-polish-01m9mewkgd1nhr7wyqjt8x4fx6
---

## Annotation scope

Read `switch-normative` from the same statement block used to detect a keyword change. Keep the existing exact comment syntax and match the annotation against the heading text with inline HTML comments and surrounding whitespace removed.

Apply scenario heading normalization to the requirement before checking for a shared name. Also compare annotation targets so comments in just one heading cannot let an annotation apply across blocks. Use the existing requirement and scenario keys to pair base and modified blocks.

## Regression coverage

Exercise both keyword switch directions with annotations in the statement and in the scenario. Check that removing `only` requires an annotation in each affected block when the headings share a target, including when either or both headings contain comments.
