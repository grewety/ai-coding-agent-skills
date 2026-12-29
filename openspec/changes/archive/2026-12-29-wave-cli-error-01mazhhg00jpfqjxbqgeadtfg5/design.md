---
metadata_version: 1
artifact: design
change: wave-cli-error-01mazhhg00jpfqjxbqgeadtfg5
---

# Design

## Pagination and verification

Keep non-paginated responses parsed as their original JSON values. For paginated requests invoke `gh api --paginate` without `--slurp` and decode complete top-level JSON array documents, respecting strings, escapes and nesting rather than splitting on bracket text. Normalize concatenated pages (`[...][...]`, including whitespace), a single page (`[...]`), and an already wrapped array of pages (`[[...],[...]]`) to the array-of-pages consumed by `listPulls`. Preserve page order and contents. Disambiguate the empty array as a valid empty page; a successful command with empty stdout represents no pages and must still fail the existing nonempty-inventory check. Reject malformed, truncated, trailing non-JSON, or non-array pages. Keep non-zero exit, spawn error and JSON errors fail-closed; retain all identity and inventory checks in `verifyRemoteClaims`.

## Tests and distribution

Use isolated fake `gh` execution and synthetic responses to verify actual arguments and complete pagination, including nested data, bracket characters and escapes in strings, wrapped and concatenated pages, one empty page, empty stdout, malformed output, nonzero exits and spawn failures. Exercise remote claim verification so incomplete evidence cannot become verified. Synchronize canonical skill and CLI versions, bundle, scaffold baseline, current distribution guidance and affected version assertions without rewriting historical references or concurrent work. Respect `scripts/limits.json` headroom (README warning 15200 bytes, package maximum 60 files); do not sacrifice clarity or invariants to fit limits.
