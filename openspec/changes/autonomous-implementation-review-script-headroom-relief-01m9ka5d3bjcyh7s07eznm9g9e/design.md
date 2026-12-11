---
metadata_version: 1
artifact: design
change: autonomous-implementation-review-script-headroom-relief-01m9ka5d3bjcyh7s07eznm9g9e
---

## Approach

Consolidate repeated helpers in the existing reviewer package. Share worktree snapshot
identity comparisons and retain path checks and their diagnostics. Reuse ledger
locking, reservation parsing and process settlement while preserving the original
order of custody checks, publication and cleanup. Reuse candidate evidence reads
and writes while retaining the CLI flags, exit statuses, proof checks and receipt
fields. Share input inventory and packet bookkeeping with the existing byte,
hash, and containment checks. Use the existing preflight module for the scope
and postimage checks that local fixes and targeted PR fixes have in common.

## Boundaries

Each of the four scripts must be strictly below 40,000 bytes. Keep the reviewer
skill within 5,500 characters, the reviewer package at 42 files and the test
inventory at 75 files. Keep the delivery versions at 1.24.15 and shared runtime
helpers byte-identical across packages. The root scripts, candidate guard tests,
CI workflows and current specs are outside the edit scope.

## Verification

Run the named suites present in the checkout. Use the current candidate,
Direct-CLI receipt and runtime, Git safety, incremental review, and orchestration
correction suites for the two reviewer suites absent from the test inventory.
Run strict OpenSpec validation and metadata validation with issue enforcement.
Build the distribution and run the candidate guard against `origin/main`.
Verify zero failures, warnings and headroom alerts and report the measured script
sizes and clean local commit.
