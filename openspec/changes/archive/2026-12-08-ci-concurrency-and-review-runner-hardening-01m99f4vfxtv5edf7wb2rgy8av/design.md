---
metadata_version: 1
artifact: design
change: ci-concurrency-and-review-runner-hardening-01m99f4vfxtv5edf7wb2rgy8av
---

## Context

Wave 15 Windows CI jobs took approximately 574, 528, 342 and 173 seconds. The candidate gate already compares catalog and skill versions. The worktree review launcher isolates credentials and verifies filesystem denial before launch.

## Goals / Non-Goals

Reduce obsolete CI work, bring the Windows estimates within the existing time and spread limits, and catch mechanical contract regressions locally. Support parallel worktrees and explicitly provisioned Claude OAuth while preserving checkout integrity. Hosted timing and live OAuth qualification are outside the local gates.

## Decisions

- Group verification by workflow and ref and cancel superseded jobs. Keep the existing event triggers, verification graph and permissions.
- Allocate each Wave 15 job total proportionally to its prior file weights and blend the result equally with those weights, rounded to 100 ms. This accounts for a single run's noise without changing the fixture scheduler or inventing per-file observations.
- Compare the operations workflow guide and known documentation assertions against canonical versions. Check selected skill and documentation contracts by reading source text without running candidate test code.
- Record the worktree HEAD and its current branch entry, alongside the existing status and content digests. Recheck the selected base and ancestry before and after the review. Ignore unrelated branch advancement.
- For `--host-auth`, require a host-provisioned `CLAUDE_CODE_OAUTH_TOKEN` from Claude's `setup-token` command. Use it only in the sandboxed client environment, switch Claude to plan mode, and keep project-write denial and process settlement. The signed-in desktop profile remains outside the sandbox.
- Carry advisory low findings from approved prior verdicts into the delta prompt. Fresh approvals still require an empty findings list.

## Risks / Trade-offs

The Windows load estimates are a scheduling model. Comparable hosted runs determine wall-clock performance. Static contract checks depend on wording already asserted in the offline test suites. Live OAuth requires separately authorized qualification.
