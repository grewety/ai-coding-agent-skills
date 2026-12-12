---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-open-sinks-and-retire-polish-01m9n8mj7feq1t51dz77dp6ssd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/832
---

## Why

Moving existing filesystem helpers into a packaged script passed local checks and blocked PR #830. Retirement also retried permanent refusals when paths contained error names and could leave read-only Windows files behind.

## What Changes

- Block added dynamic opens and receiver writes in the candidate gate.
- Classify removal retries by system codes and Git diagnostics. Clear the Windows read-only attribute on verified residual files before deletion.

## Capabilities

No capability changes. These corrections affect local repository checks and cleanup only.

## Impact

Only the two repository scripts and their focused tests change. Package contents, publication authority and current specs stay unchanged.
