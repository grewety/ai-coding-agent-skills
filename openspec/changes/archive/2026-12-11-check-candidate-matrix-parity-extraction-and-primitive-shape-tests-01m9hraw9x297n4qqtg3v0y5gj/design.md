---
metadata_version: 1
artifact: design
change: check-candidate-matrix-parity-extraction-and-primitive-shape-tests-01m9hraw9x297n4qqtg3v0y5gj
---

## Decisions

- Put the matrix checks and their shared tokenizer in
  `scripts/matrix-parity.mjs`. Bind the existing repository file access and
  YAML parser in the candidate gate to preserve file handling and keep the new
  module free of imports.
- Preserve the candidate gate's two-argument matrix check and continue using
  the same tokenizer for the script sink check.
- Extend the existing manifest shape cases. Each subtest restores the valid
  manifest with its cleanup hook and asserts the exact diagnostic.

## Verification

Run the candidate, OpenSpec metadata, and OpenSpec reference tests, both
OpenSpec validators, the distribution build, and the candidate gate against
`origin/main`. Check the gate reports no warnings and measure the script
directly against the 40,500-byte limit.
