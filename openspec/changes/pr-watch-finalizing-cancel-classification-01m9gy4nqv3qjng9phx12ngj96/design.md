---
metadata_version: 1
artifact: design
change: pr-watch-finalizing-cancel-classification-01m9gy4nqv3qjng9phx12ngj96
---

## Classification

The running-state check treated an active rollup entry as sufficient even if
the exact-head Actions workflow and all of its jobs were already terminal.
It returned before inspecting the cancelled shard's runner-acquisition
annotation.

Return `RUNNING` immediately while any Actions run or job is active, with
zero annotation requests. Reconcile stale active rollup entries only when
Actions has settled and there is stopped work to explain. Match the exact
repository, run and job URL from the terminal attempt inventory. Successful
and skipped siblings can explain stale active rollup entries. Failed and
cancelled jobs still need terminal failure evidence. Skip job inventory reads
for successful or skipped runs and retain any active rollup checks when no
stopped work needs outage verification.
Unmatched active checks and unresolved review threads defer annotation reads.

A single job named exactly `verify` with a cancelled conclusion and zero
steps needs no annotation only after a non-`verify` sibling in the same run
has a verified runner-acquisition outage. A verified outage in another run
does not qualify. Account for all other terminal failures before returning
rerun advice.

Preserve job timing and active-step details when Actions supplies them.
When the rollup alone shows active work, report bounded check names and
statuses in `activeChecks` and leave `jobs` empty. Keep the final PR-head readback and the
read-only transport for all outcomes.

## Verification

Exercise active runs with zero annotation reads, stale rollups after workflow
completion, cancelled aggregates with and without same-run outage evidence,
external active checks, competing failures, and head changes using the
existing mocked transport. Run the required targeted
suites, strict OpenSpec and metadata validation, the distribution build and
the candidate gate against `origin/main`.
