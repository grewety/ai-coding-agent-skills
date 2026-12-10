---
metadata_version: 1
artifact: design
change: pr-watch-finalizing-cancel-classification-01m9gy4nqv3qjng9phx12ngj96
---

## Classification

The running-state check treated an active rollup entry as sufficient even if
the exact-head Actions workflow and all of its jobs were already terminal.
It returned before inspecting the cancelled shard's runner-acquisition
annotation. The same guard also deferred assessment whenever the workflow
status remained in progress during aggregate settlement.

Use the Actions attempt inventory to identify a single exact `verify` job in
the same run as a zero-step cancelled shard. Match active rollup entries to the
aggregate's repository, run and job URL. Keep other active work and unresolved
threads ahead of annotation reads. Require the existing exact-head GitHub
Actions annotation proof for the cancelled shard and account for competing
terminal failures before returning rerun advice. Retain measured failures or
active details when the evidence does not establish an outage.

Preserve job timing and active-step details when Actions supplies them.
When the rollup alone shows active work, use its bounded check name and status
to populate the running snapshot. Keep the final PR-head readback and the
read-only transport for all outcomes.

## Verification

Exercise in-progress and completed runs, pending and completed aggregates,
exact rerun output, genuine active work and failures, unbound checks, and
head changes using the existing mocked transport. Run the required targeted
suites, strict OpenSpec and metadata validation, the distribution build and
the candidate gate against `origin/main`.
