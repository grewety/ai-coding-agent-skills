---
metadata_version: 1
artifact: tasks
change: fix-win-lease-flake-and-readme-headroom-01mayk1677kz2q8yprqmyegjmy
---
# Tasks

## 1. Fixture and README

- [x] 1.1 After matching approval and bounded local grant, implement the bounded ESRCH-only high-PID probe in the existing preclaim fixture, preserving live-owner rejection and all stale takeover checks; run `node --test tests/delivery-operations-supervisor-runner-preclaim.test.mjs` and verify the 84-file shard inventory is unchanged.
- [x] 1.2 Tighten README prose per design to at most 14,750 bytes; compare links, table rows, version pins, commands and guidance with the base and run `node --test tests/documentation.test.mjs tests/release-notes.test.mjs tests/skills.test.mjs`.

## 2. Integration verification

- [x] 2.1 Run all exact verification commands in the proposal, inspect candidate output and scope, and retain results including any unavailable native Windows evidence; resolve failures within the approved scope or stop for material drift.
