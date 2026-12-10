---
metadata_version: 1
artifact: proposal
change: pr-watch-finalizing-cancel-classification-01m9gy4nqv3qjng9phx12ngj96
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/528
---

## Why

The Wave 63 PR snapshot reported `RUNNING` with no active runs or jobs
after the Actions run had completed and the rollup still showed active checks.
The Supervisor had to inspect the workflow manually to identify the outage.

## What Changes

- Reconcile stale rollup entries against exact terminal Actions jobs in
  completed runs. Report rerun advice only after all Actions work settles
  and runner-acquisition evidence accounts for the terminal failures.
- Keep active Actions job details in `jobs` and report rollup-only active
  checks separately in `activeChecks`.
- Extend the existing snapshot fixtures and update Supervisor to 1.14.3
  and the delivery-operations bundle to 1.23.4.

## Capabilities and authority

The approved phase brief sets `scope_specs: none`. The scope is a correction
to the existing snapshot behavior, with a follow-up local commit after verification.
Publication and integration require separate authority.
