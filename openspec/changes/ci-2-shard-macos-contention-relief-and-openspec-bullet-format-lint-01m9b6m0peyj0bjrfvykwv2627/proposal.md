---
metadata_version: 1
artifact: proposal
change: ci-2-shard-macos-contention-relief-and-openspec-bullet-format-lint-01m9b6m0peyj0bjrfvykwv2627
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/365
---
## Why

The three-job macOS matrix increases overlap between macOS verification jobs. OpenSpec also needs a deterministic check to catch missing list bullets on scenario clauses before review.

## What Changes

- Use two balanced macOS shards in an eleven-job native matrix. Keep one Ubuntu job and eight Windows shards with complete coverage on each OS.
- Verify that the heaviest calibrated files occupy distinct shards and specify how unmeasured files receive weights.
- Extend the read-only OpenSpec metadata gate to reject bare plain or bold scenario clauses in current specs and active deltas. Ignore fenced examples and historical deltas.

## Capabilities

- `native-test-scheduling` updates matrix coverage, hotspot separation and fallback weighting.
- `openspec-integration` specifies the scenario bullet check.

## Impact

The Driver owns the scoped files, targeted local verification, local commit and private handover. The Supervisor owns independent review and publication. Skill packages, archive contents and hosted performance measurements are outside this phase.
