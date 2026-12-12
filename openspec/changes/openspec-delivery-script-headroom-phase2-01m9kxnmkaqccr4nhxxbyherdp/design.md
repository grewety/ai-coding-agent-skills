---
metadata_version: 1
artifact: design
change: openspec-delivery-script-headroom-phase2-01m9kxnmkaqccr4nhxxbyherdp
---

## Decisions

- Reuse protected finish validation and response construction within the
  existing script. Keep the existing proof requirements and reason codes.
- Reuse the preflight assertion and regular Git blob predicate in the
  planning inventory. Preserve file type, mode, size, and identity checks.
- Use the existing CLI dispatcher for simple commands and share local
  status routing. Preserve commands, flags, response fields, and exit codes.
- Keep filesystem call sites and their path validation in place.

## Verification

Verify the size of every skill script, run the affected test suites and
both OpenSpec validators, build the distribution, and run the candidate
gate against origin/main.
