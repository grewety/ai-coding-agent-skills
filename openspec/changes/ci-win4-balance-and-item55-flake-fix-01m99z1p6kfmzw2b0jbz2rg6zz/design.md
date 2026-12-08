---
metadata_version: 1
artifact: design
change: ci-win4-balance-and-item55-flake-fix-01m99z1p6kfmzw2b0jbz2rg6zz
---

## Decisions

Use the elapsed Windows test steps from PRs #306 and #308 to redistribute the slow files from shard 4. Allocate each step across its suites in proportion to matched top-level TAP durations, with a minimum contribution of one second or 30% of the prior weight, whichever is greater. Average the two observations, normalize to the previous Windows weight total, and round to 100 milliseconds. Keep deterministic whole-file assignment, the existing fixture scheduler, and the macOS weights. Treat six minutes as a hosted Windows target requiring comparable CI evidence.

Open the journal in each contender before signalling readiness. Release both only after both snapshots are ready. The competing appends exercise the same empty sequence slot, and journal readback happens after both processes exit. This avoids mixing the append conflict with a read during publication and temporary-link cleanup. Report unexpected subprocess errors separately from a clean conflict.

Keep the guarded read. Use regular-file metadata to disambiguate its shared non-regular or oversized error, and retain other read errors with the repository-relative script path.
