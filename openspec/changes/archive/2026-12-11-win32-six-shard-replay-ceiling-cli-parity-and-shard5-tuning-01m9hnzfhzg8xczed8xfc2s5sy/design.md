---
metadata_version: 1
artifact: design
change: win32-six-shard-replay-ceiling-cli-parity-and-shard5-tuning-01m9hnzfhzg8xczed8xfc2s5sy
---

## Six-shard search

Adding the separation rule alone raised the calibrated two-lane peak from
183.600 s to 190.900 s and the worst replay lane peak from 198.117 s to
204.896 s. The selected search compares balanced layouts using the sum of
the calibrated lane peak, worst replay lane peak, and worst replay summed
span. The eight-shard search retains its existing score.

Initial placement gave both Low-Touch Delivery and Candidate Review three
eligible shards with the new rule. Before the change they had four and three,
respectively. Read-Only Review still had its existing single eligible shard
and ran first among the companions. The two suites now run on different
shards, and each layout deterministically assigns all 75 files exactly once.

## Modeled results

Each entry shows the maximum two-lane peak and maximum summed span in seconds
across the layout. Replay rows use the saved hosted file spans. Comparable
Blacksmith runs are needed to measure wall-clock impact.

| Inputs | Windows 6 before | Windows 6 after | Windows 8 before and after |
| --- | ---: | ---: | ---: |
| Calibrated weights | 183.600 / 366.000 | 183.300 / 366.000 | 166.500 / 274.500 |
| Wave 57 replay | 197.234 / 394.402 | 197.234 / 394.402 | 184.466 / 334.824 |
| Wave 58 replay | 198.117 / 395.861 | 197.604 / 394.843 | 190.908 / 317.599 |
| Wave 59 replay | 186.163 / 371.190 | 186.163 / 371.190 | 167.580 / 316.325 |

Shard 5/6 retains Evidence Retention, Task-Guided PR-fix Lineage, OpenSpec
References, and Workflow Hardening. Agent Setup, AGY Implementer, Delivery
Operations Briefs, Implementer Runtime, OpenSpec Metadata, Review Git Safety,
Run Implementer, and Worktree Lifecycle join it. Intent-Driven ADR, Finish
Credits, Local Profile Installation, Low-Touch Delivery, Native Installation,
Pages Parity, and Candidate Review move to other shards. Shard 5/6's worst
replay lane peak falls from 197.974 s to 192.039 s, and its worst summed replay
span falls from 395.861 s to 381.417 s.
