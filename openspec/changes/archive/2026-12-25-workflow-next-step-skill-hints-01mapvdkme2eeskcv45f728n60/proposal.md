---
metadata_version: 1
artifact: proposal
change: workflow-next-step-skill-hints-01mapvdkme2eeskcv45f728n60
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1022
---

## Why

People returning to a delivery vault need to know what is active, which work is ready and which skill can help without starting a train. Completed stages also need short handoffs that respect the operator's grants.

## What Changes

- Add a read-only Supervisor `next [<project>]` route and reject malformed requests before inspection.
- Return advisory JSON hints after brief transitions and wave planning while preserving plain output, existing recommendations and manual resume.
- Teach six stage owners and both onboarding guides to suggest only immediate next steps at milestones.

## Capabilities

### Modified Capabilities

- `release-train-supervision` distinguishes cold-start inspection from manual and bounded supervision.
- `delivery-wiki` reports state-based next steps.
- `openspec-integration` defines concise advisory handoffs.

## Impact

Update the wiki CLI, three plugin bundles, portable skills, documentation and tests in the isolated worktree. No change to grants, dispatch, installation, commit conventions or protected finish. Local verification and commit only. Publication and integration remain separate.
