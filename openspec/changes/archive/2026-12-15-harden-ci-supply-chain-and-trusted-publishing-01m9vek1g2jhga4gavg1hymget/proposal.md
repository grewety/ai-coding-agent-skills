---
metadata_version: 1
artifact: proposal
change: harden-ci-supply-chain-and-trusted-publishing-01m9vek1g2jhga4gavg1hymget
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/977
---

## Why

Dependency lifecycle scripts run during workflow installs, and the release workflow can use a long-lived npm credential. Both increase the impact of a compromised dependency or credential.

## What Changes

- Disable lifecycle scripts for every workflow dependency install.
- **BREAKING** Remove token publishing. Only repositories configured for npm Trusted Publishing can publish the wiki CLI.
- Cover both policies in offline workflow tests and update operator guidance.

## Capabilities

### Modified Capabilities

- `ci-supply-chain` covers installation and the optional npm release job.

## Impact

The four workflows retain existing triggers, runner selection and verification gates. The Driver may commit locally. Registry configuration, secret management, integration and publication remain outside this change.
