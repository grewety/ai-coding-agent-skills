---
metadata_version: 1
artifact: proposal
change: test-shard-win32-shard4-rebalance-path-normalization-and-spec-fidelity-01m9j57xp21ch58xtmqaj91p01
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/609
---

## Why

Blacksmith Windows shard 4/6 had the longest median job time across Wave 77 at 148 seconds, while shard 5/6 took 118 seconds. Targeted runs also reject paths with a leading current-directory prefix, and the timing specification omits two observable outcomes.

## What Changes

- Separate two pairs of suites that ran together on shard 4/6 and verify that three suites move to shard 5/6.
- Accept a single leading `./` or `.\` on targeted paths under `tests/` while enforcing the discovered inventory.
- Test the shipped seeds against the six-shard hotspot rules and restore the normative timing requirements.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates Blacksmith Windows placement and targeted selection.

## Impact

The shard runner, its unit suite, and the native test scheduling specification change. The 75-file inventory, replay ceilings, eight-shard Windows layout, and both macOS layouts remain stable. This phase authorizes one local commit. The Supervisor owns independent review and publication.
