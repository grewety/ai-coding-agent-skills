---
metadata_version: 1
artifact: design
change: test-shard-targeted-files-runner-and-seed-replay-guards-01m9j38x4q0911eayaphcx78qd
---

## Decisions

- Resolve targeted names against discovery after normalizing the optional `tests/` prefix and Windows separators. Preserve caller order across `--files` and `--file`. Reuse the fixture runner with timings enabled and its filename-sorted timing output.
- Check every Blacksmith Windows seed group with the same pairwise eligibility rule used for ordinary placement. Validate replay run and ceiling counts with a pure helper so tests can supply synthetic mismatches.
- Compare all four native shard assignments with the integrated baseline and retain the existing replay ceilings.
