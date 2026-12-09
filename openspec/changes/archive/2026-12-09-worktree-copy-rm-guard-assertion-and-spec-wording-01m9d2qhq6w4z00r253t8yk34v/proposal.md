---
metadata_version: 1
artifact: proposal
change: worktree-copy-rm-guard-assertion-and-spec-wording-01m9d2qhq6w4z00r253t8yk34v
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/441
---
## Why

The Wave 43-B review found that the non-directory staging cleanup test checked the replacement file without directly measuring removal calls. It also found that the isolated dependency requirement dropped the word “Existing” from its compatibility clause.

## What Changes

- Assert zero `rmSync` calls during the guarded cleanup and verify the replacement regular file retains its contents.
- Restore “Existing link and skip modes SHALL retain their behavior” and keep all eight scenarios verbatim.

## Capabilities

### Modified Capabilities

- `worktree-readonly-review` — Restore the isolated dependency compatibility wording.

## Impact

The lifecycle CLI keeps its current behavior. Issue #441 tracks the two review follow-ups. The Driver phase brief authorizes local verification, a local commit, and a private handover. The Supervisor owns independent review and publication.
