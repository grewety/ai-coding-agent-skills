---
metadata_version: 1
artifact: design
change: trim-root-agents-md-codex-budget-01m9rgfq6gkdh12dp98vxr8xdt
---

## Context

The root exceeds the default instruction budget by 1,268 bytes. The local gate already re-exports and calls `checkByteCaps` and filters `byte_caps` warnings into `headroomAlerts`. Existing package and projected spec checks do not cover the root file.

## Goals / Non-Goals

Recover at least 4,036 bytes now and give contributors 2,048 bytes of warning before the ceiling. Keep the 30,000-byte delivery target separate from the ongoing 32,768-byte limit. Leave nested files, client settings, distribution versions and delivery custody unchanged.

## Decisions

1. Shorten repeated operational guidance in Local Contracts and Work Guidance. Point to existing owners in `docs/` and category contracts for procedural detail. Keep authorization, conditions, prohibitions and stop rules explicit at the root. Compare each changed rule with its parent and check that each pointer resolves. Preserve all eight HTML lines byte for byte, every pin and the complete text from `## Verification` through the end of the Child DOX Index.
2. In `scripts/check-candidate-contracts.mjs`, inspect the root path with `lstatSync`. Only absence skips the measurement. Fail `byte_caps` for symlinks, directories and other non-regular entries before resolving any target. Require the regular file's canonical path to remain inside the repository. Check its on-disk byte size for overflow first, then warning, using the existing callbacks and exact messages in the delta. Reuse the CLI reporting path.
3. Add isolated cases in `tests/check-candidate.test.mjs` with a multibyte prefix and ASCII padding calculated in bytes at 30,719, 30,720, 32,768 and 32,769. Assert exact diagnostics, including silence on absence, without changing existing fixtures. For `checkCandidate`, pad a valid root in an isolated copy so unrelated contract checks still pass. Verify warning propagation and failure attribution. In `tests/documentation.test.mjs`, check actual root bytes against 32,768 and require both final headings.

## Risks / Trade-offs

Literal tests cannot detect every lost obligation. Review the parent diff alongside `checkAgentLimits`, documentation assertions on policy, naming and limits, the shared agent profile rule in `tests/skills.test.mjs` and the mechanical companion assertion in `tests/claude-packaging.test.mjs`. Retain all existing checks. Stop if the target requires weakening any rule. The root cap alone cannot guarantee space for additional instruction files or smaller user-configured limits.
