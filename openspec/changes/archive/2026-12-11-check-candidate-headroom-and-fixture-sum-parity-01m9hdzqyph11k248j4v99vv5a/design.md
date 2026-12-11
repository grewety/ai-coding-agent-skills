---
metadata_version: 1
artifact: design
change: check-candidate-headroom-and-fixture-sum-parity-01m9hdzqyph11k248j4v99vv5a
---

## Context

The candidate gate imports sharded test suites in an isolated Node process to
inspect fixture registrations. The native shard tests compare recorded fixture
durations with each enforced suite's worker total.

## Decisions

- Give fixture parity an independent module and move the export host-path probe
  and shared subprocess runner out of the candidate entry point for byte headroom.
- Keep one bounded subprocess for fixture discovery and suppress test bodies.
  Isolate suite-local imports so shared helpers register fixtures for every suite
  that loads them. Read manifests through the existing guarded file reader.
- Sum recorded durations over the suite's registered fixtures and compare with
  the sum of that suite's worker estimates. Report the suite and both totals on
  failure. Keep the existing duration checks for the integration suite and the
  exemptions for legacy suites with incomplete duration records.
- Feature-detect synchronous module hooks and report a skipped check with the
  minimum compatible Node version when the hooks are unavailable.

## Verification

Exercise mismatch, matching totals, legacy registrations and missing hook
support in the existing candidate suite. Run the shard and OpenSpec tests,
strict and metadata validation, the distribution build and the full local
candidate gate. Verify byte headroom and the fixture check duration on Windows.
