---
metadata_version: 1
artifact: proposal
change: ci-windows-shard-balance-and-static-sast-lint-01m99n55y9h2mvqmnc07w2c5fc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/298
---

## Why

Wave 16 Windows jobs ranged from 40 seconds to 11 minutes 43 seconds. Local candidate checks also miss raw filesystem sinks that surface during hosted review, the Claude runner requires a separately exported OAuth token, and a failed branch deletion can leave an operator without the linked checkout.

## What Changes

- Recalibrate the four Windows verification shards against observed job timings.
- Check candidate scripts for direct dynamic filesystem path sinks.
- Allow explicit Claude host authentication to use a protected local credential file when the environment token is absent.
- Check branch ancestry before retiring a linked checkout with branch deletion.

## Capabilities

### Modified Capabilities

- `native-test-scheduling`
- `delivery-preflight-automation`
- `worktree-readonly-review`
- `openspec-protected-finish`

## Impact

The changes affect repository-local verification, review and worktree tooling. Independent review and publication belong to the Supervisor.
