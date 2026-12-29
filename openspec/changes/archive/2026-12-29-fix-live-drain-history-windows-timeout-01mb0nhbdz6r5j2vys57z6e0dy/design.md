---
metadata_version: 1
artifact: design
change: fix-live-drain-history-windows-timeout-01mb0nhbdz6r5j2vys57z6e0dy
---

# Live drain history fixture

## Context

With eight workers on Windows shard 5/12, the reported runs took 344 seconds on PR #1203 and 342.4 and 347.3 seconds on PR #1205. The runner checks its overall 300-second deadline during event processing. Each event saves intent, persists the event with `put()`, then saves the receipt and cursor. These atomic writes each incur an `fsync` on NTFS.

## Goals and non-goals

Exercise live draining beyond the four-turn non-live limit, waiting for publication and continuing after terminal delivery. Preserve the real runner and filesystem. Leave the recovery suite registration, duration inventory, specifications and production code untouched.

## Decisions

Keep the existing scenario and call through to `drain(ctx, child, check, true)`. Return five consecutive batches of five progress events numbered 1 through 25. On calls six and seven return empty arrays. On call eight deliver terminal sequence 26. Keep the existing identity and event construction.

Assert `seen` equals `[0, 5, 10, 15, 20, 25, 25, 25]`. The three requests at cursor 25 prove that both empty polls leave it unchanged. Require `runSite()` to report `exhausted` and read back `lastAckSeq === 26` for the first child.

Reducing the number of batches to four would lose the boundary check. Mocking writes would lose persistence coverage. Raising the deadline would change production behavior.

## Risks and verification

The smaller fixture exercises fewer events per batch while retaining multiple sequential acknowledgements in every progress batch. The write count predicts less I/O, but Windows timing still needs comparable runner evidence.

During authorized implementation, run `node --test --test-name-pattern="runner: live drain handles long publication history" tests/delivery-operations-supervisor-runner-recovery.test.mjs` and confirm the nested case runs and passes. Run the entire recovery suite and repository gates. Check the implementation diff for changes outside the one fixture. Evaluate the 300-second target on equivalent Windows CI when available.
