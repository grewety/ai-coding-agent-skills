---
metadata_version: 1
artifact: proposal
change: pr-watch-finalizing-cancel-classification-01m9gy4nqv3qjng9phx12ngj96
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/528
---

## Why

The Wave 63 PR snapshot reported `RUNNING` with no active runs or jobs
after macOS shards were cancelled while the verification aggregate settled.
The Supervisor had to inspect the workflow manually to identify the outage.

## What Changes

- Recognize exact-head runner-acquisition cancellations while the same run's
  single `verify` aggregate is settling, and report the exact rerun advice
  when the evidence accounts for all terminal failures.
- Include available check details in running snapshots when Actions has no
  active runs or jobs. Preserve genuine active work, measured failures and
  unresolved review threads.
- Extend the existing snapshot fixtures and update Supervisor to 1.14.3
  and the delivery-operations bundle to 1.23.4.

## Capabilities and authority

The approved phase brief sets `scope_specs: none`. The scope is a correction
to the existing snapshot behavior, with one local commit after verification.
Publication and integration require separate authority.
