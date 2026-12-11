---
metadata_version: 1
artifact: proposal
change: pr-watch-retry-transient-incomplete-check-run-rollup-01m9hypjptffx7e2mkavdhdejb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/589
---

## Why

The archive PR watch in Wave 74 stopped on its first observation because
the GraphQL rollup and REST check-run inventory briefly disagreed. A second
watch two seconds later confirmed that all checks had settled.

## What Changes

- Retry incomplete cross-API check-run observations during bounded
  `pr-watch --settle-all` polling.
- Report an unverified rollup if the inventories still disagree at the deadline.
- Keep exact-head identity, run validation, and confirmation mandatory.
- Cover reconciliation and persistent mismatch with deterministic fixtures.

## Capabilities

This correction uses `skip_specs: true` and preserves the existing exact-head
PR watch contract.
