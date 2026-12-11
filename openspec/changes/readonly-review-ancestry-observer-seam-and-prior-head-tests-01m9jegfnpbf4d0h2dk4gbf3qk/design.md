---
metadata_version: 1
artifact: design
change: readonly-review-ancestry-observer-seam-and-prior-head-tests-01m9jegfnpbf4d0h2dk4gbf3qk
---

## Decisions

- Invoke the argument observer with a new array immediately before each
  `rev-list` read. Determine ancestry from the real Git result and preserve
  the existing equal-revision handling and divergence errors.
- Assert the full argument arrays for the base-to-candidate, prior-to-candidate,
  and base-to-prior ranges, including the trailing Git path separator.
- Exercise an observer that mutates its copy and returns a truthy buffer.
  Verify that real Git succeeds on related revisions in the long-path fixture
  and rejects a divergent base with the observer attached.
