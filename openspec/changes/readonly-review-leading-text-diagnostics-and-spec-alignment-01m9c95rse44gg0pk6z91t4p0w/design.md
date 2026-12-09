---
metadata_version: 1
artifact: design
change: readonly-review-leading-text-diagnostics-and-spec-alignment-01m9c95rse44gg0pk6z91t4p0w
---

## Decisions

- Preserve BOM and fence normalization, then strictly parse the full candidate payload before classifying a failure. Empty payloads and valid non-object JSON retain their existing diagnostics.
- On a parse failure, look for a strictly valid object ending the payload. Scan backward from the final brace and account for quoted strings and escapes. Keep the strict diagnostic for unfinished JSON containers and invalid object suffixes. A detected object suffix serves only to select the diagnostic.
- Add the Pages parity argument boundary to the existing concurrency requirement and remove its standalone requirement from the worktree review capability. Preserve the other scenarios in both modified requirements.
