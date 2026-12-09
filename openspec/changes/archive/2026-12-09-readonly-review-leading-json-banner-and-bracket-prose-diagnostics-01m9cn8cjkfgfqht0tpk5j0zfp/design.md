---
metadata_version: 1
artifact: design
change: readonly-review-leading-json-banner-and-bracket-prose-diagnostics-01m9cn8cjkfgfqht0tpk5j0zfp
---

## Decisions

- Strictly parse the complete report first. After failure, keep the existing backward scan for a possible object suffix and require that suffix to pass strict parsing before emitting the leading-output hint.
- For an object-like prefix, require a line break before the suffix and verify that the prefix is either a strictly valid object or a closed single-line banner with one unquoted key and a bare-word value. Incomplete containers and duplicate-key prefixes retain the strict diagnostic.
- Exempt a closed bracket tag followed by prose from the array-fragment heuristic. Keep the guard for an opening array or an array fragment while checking the report suffix.
