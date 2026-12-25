---
metadata_version: 1
artifact: proposal
change: project-custom-review-gates-and-recap-01mapwfh4fyymjjctmwq6rr7yd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1031
---

## Why

Projects need to select domain reviews before dispatch, verify outcomes on the actual revision and learn which checks repeatedly catch defects.

## What Changes

- Declare optional phase, trigger, mode, rubric and blocking policy in project frontmatter. Resolve gates from the brief without executing its contents.
- Check shipped evidence against the exact head, summarize all runs and draft improvements only for recurring problems.

## Capabilities

### New Capabilities

- `project-custom-review-gates` covers project policy, wave selection, admission and recap.

### Modified Capabilities

None.

## Impact

Update the wiki starter and CLI, Supervisor packet and retrospective instructions, operations bundle, guides and synthetic tests. Existing projects default to no gates.
