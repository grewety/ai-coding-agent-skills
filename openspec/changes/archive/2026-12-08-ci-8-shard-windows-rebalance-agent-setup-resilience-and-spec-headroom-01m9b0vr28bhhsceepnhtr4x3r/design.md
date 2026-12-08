---
metadata_version: 1
artifact: design
change: ci-8-shard-windows-rebalance-agent-setup-resilience-and-spec-headroom-01m9b0vr28bhhsceepnhtr4x3r
---
## Timing calibration

Use the local Wave 27 file wall-time summaries from PR #352 run 48071126217 and PR #353 run 48073800005. Every file has a measurement for each platform in both runs. Average the Windows samples and use a 1:3 weighting toward the more recent sample on macOS, rounded to 100 ms. On macOS an equal-weight ranking would put incremental review, Task-Guided PR-fix lineage and protected finish on three separate shards, leaving no eligible shard for Goal-First PR-fix lineage under the existing separations.

Keep least-loaded placement and the existing hotspot constraints. Check that the eight highest-weight Windows files occupy separate shards. Use summed weights for balance and estimate wall time by placing whole-file weights from heaviest to lightest on the less-loaded of two lanes. The model omits setup, build and contention. Wave 27 saw a 283.155-second protected-finish file on Windows, so comparable hosted measurements are still required to credit the wall-time target.

## Windows fixture reliability

Increase the bounded recursive cleanup retry window for Windows. Retry only when a cold shim launch produces no PID witness, with fresh paths and bounded backoff. Record elapsed time and shim launch progress for failures. Once a PID is available, enforce the full five-second timeout and immediate `ESRCH` check.

## Spec projection

Carry the current-spec revisions in native deltas. Preserve scenario conditions and outcomes, clarify the candidate script's checkout default and explicit `--repo` refusal, and combine only passing projections. Use the existing candidate gate to measure the post-archive UTF-8 size in memory.
