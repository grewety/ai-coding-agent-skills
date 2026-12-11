---
metadata_version: 1
artifact: proposal
change: test-shard-weights-single-read-and-test-file-headroom-01m9jsy2nghvfgsgtkrejzy0cp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/673
---

## Why

The Blacksmith Windows weight validator reads entry indices during validation
and reads them again during insertion. A getter can return a different key or
weight on the second read. The scheduling test file also sits within 22 bytes
of its 49,500-byte ceiling.

## What Changes

Read each weight entry once and use the same key and weight for validation and
insertion. Exercise getter-backed entries and consolidate repeated scheduling
test setup and assertions to reclaim at least 3,000 bytes.

## Capabilities

The change preserves the current native scheduling requirements and uses
`skip_specs: true`. The four pinned Windows and macOS layouts keep their exact
order and cover all 75 suites. Existing hotspots, replay ceilings, workflows,
and the test-file inventory stay in place.

## Impact

The Driver owns local implementation, verification, and one candidate commit.
The Supervisor owns independent review and GitHub publication.
