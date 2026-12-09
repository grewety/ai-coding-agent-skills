---
metadata_version: 1
artifact: design
change: readonly-review-non-object-diagnostics-and-fenced-spec-clarity-01m9c7czeg4g2srpkd80vcmv41
---

## Decisions

- Strip the optional leading BOM and reject any remaining raw BOM before extracting the existing single-fence payload. Use the same extraction for raw or fenced JSON wherever the runner already supports it.
- Identify an empty payload before parsing. Report recognizable leading text ahead of an object with the path and a command that generates clean JSON. Run the existing strict parser on the complete payload for JSON syntax and unique keys, then require an object.
- Capture the Pages parity argument boundary using the existing CLI test. Verify both affected suites and the OpenSpec validators before committing, then run the candidate check against the pinned base.
