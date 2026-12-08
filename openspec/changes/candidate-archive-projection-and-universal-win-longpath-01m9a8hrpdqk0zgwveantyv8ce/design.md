---
metadata_version: 1
artifact: design
change: candidate-archive-projection-and-universal-win-longpath-01m9a8hrpdqk0zgwveantyv8ce
---

## Context

The local gate measures current specs, while native archive can grow them. Matrix assertions can drift from CI, and the extended Windows runner previously used a separate supervisor implementation.

## Decisions

- Walk active change deltas, match requirements by heading and count projected UTF-8 bytes without writing or invoking archive. Report each change independently against the candidate current spec.
- Parse workflow YAML and inspect the two test contracts without executing them. Verify expected publishing tuples and complete unique shard coverage.
- Use the packaged native supervisor for both deadlines. Pass cancellation through its control pipe and retain the watchdog and native settlement requirements. On Windows, let the child inherit the helper's long working directory.
- Move helpers into existing reviewer modules to meet the 46,000-byte limit with the same package inventory.
- Apply the new requirements to current specs and retain the same blocks in the change deltas. Shorten wording and scenario titles in the two larger specs while preserving requirement identities and scenario triggers and outcomes.
