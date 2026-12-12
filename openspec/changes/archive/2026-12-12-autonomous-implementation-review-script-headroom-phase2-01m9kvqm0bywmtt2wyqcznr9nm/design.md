---
metadata_version: 1
artifact: design
change: autonomous-implementation-review-script-headroom-phase2-01m9kvqm0bywmtt2wyqcznr9nm
---

## Context

The three scripts start at 40,623, 40,452, and 40,316 bytes respectively.
The existing offline candidate gate checks package budgets and filesystem
sinks.

## Decisions

Reuse equivalent predicates and repeated record fields within each owning
script. Preserve exports, CLI flags and exit codes, validation order and
diagnostics, serialized keys, native command arguments, and containment and
readback checks. Preserve the existing filesystem access paths and sink
boundaries. Update the version pins and their packaging assertions together.

## Verification

Measure every reviewer script against the strict 40,000-byte target. Run
the scoped reviewer, adapter, handoff, packaging and documentation suites,
strict OpenSpec and issue metadata checks, the distribution build, and the
offline candidate gate before the local commit.
