---
metadata_version: 1
artifact: design
change: contained-review-spec-headroom-and-pr-watch-cleanup-01m9bah1wn1vhs53ffgd9hk38a
---
## Decisions

- Keep specification edits in three OpenSpec deltas. Compare projected requirements and scenario headings with the current specs. The contained review projection must fit in 32,800 bytes, and the supervision projection must fit in 33,650 bytes.
- Keep signal precedence in the classifier. Definitive measured failures win first, then unresolved threads, then active work. A single failed `verify` in a run with a possible runner-acquisition outage is assessed after these checks.
- Restrict outage evidence to passing checks and terminal checks tied to jobs the outage would explain. An unverified outage produces an explicit reason. The classifier reports any retained step failures as real CI failures and exits without a snapshot when no measured failure can be reported.
- Verify with injected read-only transport fixtures, synchronized package checks and the repository's local OpenSpec gates. Bind the private handover to the clean committed candidate.
