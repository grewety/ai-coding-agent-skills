---
metadata_version: 1
artifact: design
change: check-candidate-py-caps-and-fixture-determinism-01m9ka5d5ayq9n53az32c3s9w7
---

## Reviewer byte cap

Match direct `.mjs` and `.py` files in the reviewer script directory. Keep the
41,500-byte hard limit and infinite warning threshold. The existing byte-cap
check reports files above the limit through `byte_caps`.

## Verification

Use the existing temporary fixture to exercise all packaged script caps.
Multibyte fixture content verifies that the check uses bytes. A reviewer
Python file at 41,500 bytes passes without a warning. Adding one byte yields
exactly one failure and no warnings. Run the scoped tests, both OpenSpec
validators, the build, and the repository candidate gate before committing.
