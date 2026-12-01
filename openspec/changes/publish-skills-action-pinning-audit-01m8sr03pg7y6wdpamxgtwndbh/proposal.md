---
metadata_version: 1
artifact: proposal
change: publish-skills-action-pinning-audit-01m8sr03pg7y6wdpamxgtwndbh
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/140
---
# Proposal

## Why

Finding 1151615154 concerns mutable actions affecting published Pages artifacts. The current publishing workflow already uses SHA pins, but the offline check names only two workflow files and can miss future additions.

## What Changes

- Audit publishing action pins, checkout credentials, permissions and event isolation; correct any deficiencies without changing deployment behavior.
- Check every YAML workflow under `.github/workflows/` for immutable external action references and exercise discovery and rejection with meaningful fixtures.
- Preserve existing checks, major-version comments, Pages build and deployment behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ci-supply-chain`: extend offline immutable-action coverage to all workflow files.

## Impact

Scope is `.github/workflows/publish-skills.yml`, `tests/ci-supply-chain.test.mjs`, and the corresponding OpenSpec artifacts. Skills, scripts and unrelated documentation are excluded. Existing Pages triggers, artifact contents, permissions and successful deployment behavior remain compatible. Planning and preparation do not authorize implementation, review launch, commits or publication; those require their respective authority.
