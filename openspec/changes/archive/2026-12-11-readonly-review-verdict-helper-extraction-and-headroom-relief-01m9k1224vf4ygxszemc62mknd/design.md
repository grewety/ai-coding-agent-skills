---
metadata_version: 1
artifact: design
change: readonly-review-verdict-helper-extraction-and-headroom-relief-01m9k1224vf4ygxszemc62mknd
---

## Module boundary

Move the pure parsing functions and their constants together. The runner
imports the helper functions it uses for candidate inputs, marketplace
metadata, and reviewer output, and re-exports `parseVerdict` from its existing
entry point. The runner retains Git inspection, reviewer launch, and file I/O.

## Verification

Run the existing review runner, OpenSpec metadata, and reference suites.
Run both OpenSpec validators, the distribution build, and the candidate
gate against the assigned base. Check both file sizes directly.
