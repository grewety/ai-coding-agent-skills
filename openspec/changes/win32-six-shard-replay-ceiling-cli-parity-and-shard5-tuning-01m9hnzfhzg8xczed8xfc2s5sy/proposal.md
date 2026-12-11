---
metadata_version: 1
artifact: proposal
change: win32-six-shard-replay-ceiling-cli-parity-and-shard5-tuning-01m9hnzfhzg8xczed8xfc2s5sy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/561
---

## Why

Blacksmith Windows shard 5/6 finished last on two of three Wave 70 pull
requests. It grouped Low-Touch Delivery and Candidate Review with Task-Guided
PR-fix Lineage, Finish Credits, and Evidence Retention. The six-shard layout
also lacked the historical replay and npm CLI parity checks requested in the
Wave 70 review.

## What Changes

- Check the complete, deterministic six-shard inventory against the npm CLI
  and cap its Wave 57–59 replay lane peaks and summed spans.
- Separate Low-Touch Delivery and Candidate Review and account for two-lane
  peaks when comparing balanced six-shard layouts.
- Preserve the eight-shard fallback assignments, the calibrated weight tables,
  the 75-file inventory, and the workflow matrices.

## Capabilities

The change uses `skip_specs: true` for local test scheduling. The Driver owns
local verification and one commit. The Supervisor owns independent review and
publication.
