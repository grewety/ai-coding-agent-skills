---
metadata_version: 1
artifact: proposal
change: worktree-spec-retirement-clarity-and-copy-cleanup-coverage-01m9d4sa18r8mrbdpwz1r7s9qf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/446
---
## Why

The Wave 44-B review flagged the compressed wording of the primary YAML package witness requirement. The lifecycle tests cover unsafe links inside copied dependencies, and need coverage for an external link substituted at the dependency root.

## What Changes

- Name link mode and copy-removal mode explicitly in the retirement witness requirement and preserve all eight scenarios.
- Test that opt-in copy retirement refuses a substituted dependency root and preserves the external target and its marker.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` — Clarify which retirement modes verify the primary YAML package witness.

## Impact

The lifecycle CLI keeps its current behavior. Issue #446 tracks the wording and regression coverage. The Driver phase brief authorizes local verification, a local commit, and a private handover. The Supervisor owns independent review and publication.
