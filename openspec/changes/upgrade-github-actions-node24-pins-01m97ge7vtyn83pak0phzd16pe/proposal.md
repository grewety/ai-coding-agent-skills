---
metadata_version: 1
artifact: proposal
change: upgrade-github-actions-node24-pins-01m97ge7vtyn83pak0phzd16pe
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/270
---
# Proposal

## Why

The Pages publishing run reported Node.js 20 deprecation warnings. Pages and versioned releases need immutable pins to upstream actions that run on Node.js 24.

## What Changes

- Update configure-pages, deploy-pages, upload-artifact and download-artifact in the Pages and release workflows to the verified Node.js 24 release commits.
- Check every action reference in those workflows for a full SHA and reject the four superseded Node.js 20 commits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

No product capability changes are planned. The workflows retain their existing publishing contracts.

## Impact

Scope covers the two publishing workflows, the publishing test and these planning artifacts. CI configuration, package layouts, skill versions and documentation are outside scope. Existing permissions, release tag checks and artifact layout remain compatible. The grant covers local implementation, verification and commits. Publication and integration require separate authority.
