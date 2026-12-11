---
metadata_version: 1
artifact: design
change: candidate-safepath-edge-cases-and-pr-watch-diagnostics-01m9k2zvtew2eek7s11ence8hh
---

## Test Design

Extend the rejection table for `safePath` with `C:foo`, `/etc/passwd`,
`a//b`, `.`, `a/./b`, and `a\x00b`. Keep the existing error assertion
and render each example as JSON in the failure message so control characters
are visible.

In the PR watch transport-precedence loop, reuse the formatted stderr and
HTTP status label for the state, observation count, and sleep assertions.

## Verification

Run the candidate, PR watch, OpenSpec metadata, and OpenSpec reference tests,
then run strict OpenSpec validation, issue metadata validation, the
distribution build, and the candidate gate against the pinned base.
