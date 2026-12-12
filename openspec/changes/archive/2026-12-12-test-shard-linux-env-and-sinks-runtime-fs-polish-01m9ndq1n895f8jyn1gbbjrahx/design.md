---
metadata_version: 1
artifact: design
change: test-shard-linux-env-and-sinks-runtime-fs-polish-01m9ndq1n895f8jyn1gbbjrahx
---

## Decisions

Pass the filtered environment through the same hook at both launch sites. Keep fallback selection and worker counts intact.

Check the flat helper name and regular file status before reading suites. Use the existing script tokenizer to ignore comments and match literal relative specifiers in static imports, re-exports and dynamic imports. Keep inventory order and tolerate unreadable suites. Computed paths remain outside the hint search.

Reuse the filesystem source recognizer for declared runtime namespaces. Traverse only default and promises subpatterns, including quoted keys. This remains a lexical check without general scope resolution or wrapper inference.

## Verification

Exercise the native and default runners and check Linux launch wiring on other hosts. Count suite reads for missing helpers. Compare added and unchanged calls for runtime imports, unrelated objects and nested keys. Check both file budgets and run candidate preflight against origin/main.
