---
metadata_version: 1
artifact: tasks
change: delivery-git-topology-and-tree-consolidation-01m95tm9574vfgkywfc8dmx6a6
---

# Tasks

## 1. Local delivery verification and package compatibility

- [x] 1.1 Consolidate fresh topology probes and bounded immutable tree, planning and history reads within one verification invocation across the four in-scope scripts. Preserve uncached Git compatibility, exact evidence and custody behavior. Exercise the new paths with focused regression controls and preserve existing controls and smoke pairs.
- [x] 1.2 Verify the canonical package stays at 49 files, the guard stays at or below 50,000 bytes, and all other delivery scripts stay at or below 55,000 bytes. Advance delivery and its affected marketplace bundle to 1.23.5, synchronize declared companions and verify package tests, build, strict OpenSpec validation, metadata and references.

## 2. Matched native acceptance evidence

- [ ] 2.1 On local Windows, compare parent baseline `27981b2` and the exact candidate using the same CommonJS preload and Task-Guided PR-fix receipt and forged-gate controls fixture. Record command and source-site counts and account for descendants separately. Require more than 50% reduction in delivery launches in the test worker (at most 2,232 versus 4,465). Use `NODE_V8_COVERAGE` and a zero-dependency Node aggregator to verify matched aggregate line, branch and function coverage parity on local Windows and on local Linux when WSL is available. Run uninstrumented matched fixture and full `npm test` timing on Windows, plus a separate serial control. Run matched full `npm test` on local Linux when WSL is available and record availability.

Task 2.1 closes with local evidence. Final finish readiness and acceptance additionally require full hosted `ubuntu-latest`, `macos-latest` and `windows-latest` test and build jobs, a passing Aikido check, and materially lower hosted CI wall time on both Windows and macOS against the approved parent baseline on the same runner classes. Require matched aggregate V8 line, branch and function parity on each of Windows, macOS and Linux. Collect macOS coverage, and Linux coverage if local WSL was unavailable, through a separately authorized hosted check without editing `ci.yml`. Record missing coverage for explicit operator disposition before finish. Collect exact-candidate hosted evidence under separate publication and CI authority.

The Driver owns task updates and Git. Implementation begins only after charter-v1 acceptance, frozen Task-Guided approval and a bounded execution grant. Independent exact-candidate review is required before finish readiness. Hosted runs, publication and integration depend on separate authority.
