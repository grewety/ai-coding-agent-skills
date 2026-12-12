---
metadata_version: 1
artifact: proposal
change: openspec-delivery-script-headroom-phase2-01m9kxnmkaqccr4nhxxbyherdp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/755
---

## Why

Three OpenSpec Delivery scripts exceed 40,000 bytes. Recover room for
maintenance and keep every skill script in the repository below that size.

## What Changes

- Consolidate repeated validation, response construction, and dispatch
  within protected finish, delivery preflight, and the delivery CLI.
- Update OpenSpec Delivery and the OpenSpec Development Claude bundle
  to 1.24.17 and synchronize their documentation and packaging assertions.

## Capabilities

The existing delivery and protected finish contracts apply. This refactor
uses the skip_specs option.

## Impact

The delivery package and test inventories stay fixed. The phase ends
with local verification and a clean commit on the change branch.
