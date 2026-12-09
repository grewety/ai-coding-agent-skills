---
metadata_version: 1
artifact: design
change: worktree-lifecycle-hooks-and-worktrunk-support-01m9e498cqxpg047ykn2n3k9qk
---

## Context

The lifecycle helper owns linked checkout creation and retirement. Orca and Worktrunk provide their own creation and removal hooks. The Driver launcher owns turn boundaries.

## Decisions

- Validate the explicit config and linked checkout before invoking the selected argv directly. A missing stage skips execution. Creation runs setup after dependency preparation. Retirement runs preservation before its final safety checks.
- Keep stage-specific checks in reviewed project hooks so Git, ADR 005 and optional multiplexer adapters can share them. Wait for successful creation setup before dispatch.
- Resolve Worktrunk before probing it, exclude WindowsApps aliases, and require a recognized version banner. Collect plugin presence through Herdr's read-only listing.

## Risks

Hook execution inherits the invoking user's environment and permissions. Review the exact commands and use idempotent scripts. Failed setup leaves the created checkout available for diagnosis and an explicit retry. Failed preservation stops retirement.
