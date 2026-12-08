---
metadata_version: 1
artifact: proposal
change: isolated-direct-node-test-execution-01m993akb37jww9wezqj67dk1b
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/293
---

## Why

Direct review tests must be runnable from an ordinary developer environment. On Windows, inherited temp-directory ACLs can invalidate synthetic spend ledgers, and runtime discovery can encounter a developer's Grok configuration above the fixture.

## What Changes

- Provision owner-private scratch for affected review fixtures during direct test runs.
- Isolate synthetic Grok runtime checks from configuration outside the fixture and exercise that isolation under a synthetic home.

## Capabilities

### Modified Capabilities

- `native-delivery-portability` covers direct test execution with inherited temp and profile settings.

## Impact

Changes are limited to test fixtures and this change record. Shipped review behavior, CI scheduling, and existing platform prerequisites are outside the scope. The Driver owns local verification and commits. The Supervisor owns independent review and publication.
