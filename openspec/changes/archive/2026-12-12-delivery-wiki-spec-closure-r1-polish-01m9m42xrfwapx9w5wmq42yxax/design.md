---
metadata_version: 1
artifact: design
change: delivery-wiki-spec-closure-r1-polish-01m9m42xrfwapx9w5wmq42yxax
---

## Context

The current delivery-wiki spec measures 31,970 B and contains 38 standalone `MUST` occurrences.

## Decisions

- Use a single `MODIFIED Requirements` section containing the 36 affected requirements.
- Replace standalone `MUST` with `SHALL` and restore "short skill" in the New project scaffold scenario.
- Trim 60 B of redundant wording to offset the 50 B added by the two restorations.

## Verification

The repository projector produces 31,960 B with 0 standalone `MUST` occurrences. Compare the projected spec with the baseline to verify all 43 requirement headings, 114 scenario headings, 4 post-heading blank lines, per-block exclusivity counts, backticked spans, and numeric values. Require ASCII quotes and apostrophes.
