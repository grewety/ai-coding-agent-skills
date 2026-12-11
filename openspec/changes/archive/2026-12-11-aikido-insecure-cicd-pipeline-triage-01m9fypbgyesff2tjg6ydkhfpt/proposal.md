---
metadata_version: 1
artifact: proposal
change: aikido-insecure-cicd-pipeline-triage-01m9fypbgyesff2tjg6ydkhfpt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/354
---
## Why

The Pages workflow can accept a manual dispatch from another ref. The release workflow checks whether a tag still points to the built commit, but does not check whether that commit came through main. Managed benchmark runners also accept manual dispatches from arbitrary refs.

## What Changes

- Restrict Pages builds and deployment to main, pin checkout to the event commit, and deploy the immutable upload named by the successful build.
- Require protected numeric release tags whose event commits are reachable from main. Bind each publisher to the immutable artifact ID from verification and fail on digest mismatches.
- Restrict managed benchmark providers to upstream main while preserving GitHub-hosted dispatches from other refs.
- Extend offline regression coverage across all four workflows. Preserve normal verification triggers, the fast-path allowlist, fork routing and the required `verify` check.

## Capabilities

### New Capabilities

### Modified Capabilities

- `ci-supply-chain` restricts publishing and managed benchmarks to eligible refs and binds promotion to verified build outputs.

## Impact

Page deployments still target the existing environment. Release operators need a version-tag ruleset that restricts creation to release owners and blocks updates and deletions. The local phase authorizes the audit, regression checks and one commit. The Supervisor owns independent review and publication.
