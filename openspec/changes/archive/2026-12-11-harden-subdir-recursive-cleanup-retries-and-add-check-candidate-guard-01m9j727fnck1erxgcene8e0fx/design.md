---
metadata_version: 1
artifact: design
change: harden-subdir-recursive-cleanup-retries-and-add-check-candidate-guard-01m9j727fnck1erxgcene8e0fx
---

## Decisions

- Set `maxRetries: 6` and `retryDelay: 50` at each cleanup site. Node
  only delays after a retryable failure.
- Reuse the candidate gate's tokenizer to inspect inline options on
  `rm` and `rmSync` calls. Check top-level properties on the second
  argument and report the path and call line. String literals, comments,
  and raw template fixture text cannot supply options to a call.
- Keep the scan local and dependency-free. Check literal
  `recursive: true` options during candidate verification. The scan
  does not evaluate variables, spreads or runtime option assembly.
- Exempt the existing async removal statement in the Windows fixture loop
  once. A duplicate statement still produces a diagnostic.
