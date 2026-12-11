---
metadata_version: 1
artifact: design
change: test-shard-win32-shard4-rebalance-path-normalization-and-spec-fidelity-01m9j57xp21ch58xtmqaj91p01
---

## Decisions

- Separate Task-Guided PR-fix lineage from Local Profile Installation, and Delivery Operations Supervisor from Finish Credits, in the six-shard Windows rules. Existing replay refinement moves Finish Credits, Implementer Claims, and Local Profile Installation from shard 4 to shard 5. Validate both replay ceiling sets against the resulting layout.
- Normalize separators before stripping the optional current-directory prefix together with `tests/`. Match the result against discovery and reject duplicates after normalization.
- Use the production seed verifier directly in the unit test and preserve a synthetic conflict test. Retain the timing status and summary clauses in the projected specification.
