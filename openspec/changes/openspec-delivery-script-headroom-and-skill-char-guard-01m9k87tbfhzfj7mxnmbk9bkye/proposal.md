---
metadata_version: 1
artifact: proposal
change: openspec-delivery-script-headroom-and-skill-char-guard-01m9k87tbfhzfj7mxnmbk9bkye
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/714
---

## Why

Two OpenSpec Delivery scripts are close to the package's per-script size limit.
The reviewer skill has recovered character headroom that its publication test
can now protect.

## What Changes

- Reduce `delivery-cli.mjs` to fewer than 40,200 bytes and
  `protected-finish.mjs` to fewer than 40,500 bytes.
- Cap the reviewer skill at 5,500 characters in the well-known package test.
- Synchronize the OpenSpec Delivery skill and development bundle at 1.24.15.

## Capabilities

This maintenance change uses `skip_specs: true`.

## Impact

Preserve CLI commands, flags, JSON, diagnostics and exit codes, as well as
protected finish's exact-head verification and custody checks. Preserve the
reviewer versions, shared helper copies, package inventory and test inventory.
Authority covers the scoped edits, required local gates and a local branch commit.
