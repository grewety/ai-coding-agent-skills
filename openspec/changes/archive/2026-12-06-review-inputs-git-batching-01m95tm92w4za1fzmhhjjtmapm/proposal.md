---
metadata_version: 1
artifact: proposal
change: review-inputs-git-batching-01m95tm92w4za1fzmhhjjtmapm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/243
---

# Proposal

## Why

The Wave 6A Windows trace of the Task-Guided PR-fix receipt and forged-gate controls attributed 2,154 Git launches to six paths in the review input reader. Reducing repeated immutable reads lowers Direct-CLI export latency and targets shorter Windows and macOS test runs.

## What Changes

- Read selected Git blobs in bounded metadata and body batches across Linux, macOS and Windows. Verify exact object identities and refuse malformed results.
- Reuse verified immutable Git inputs within one invocation, with fresh checks at custody boundaries and live reads for mutable Git and filesystem state.
- Preserve the existing review bytes, digests, exact revision and lineage checks, proof formats and offline replay. Compare against the baseline under the same test and host conditions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `contained-independent-review` gains explicit requirements for bounded, verified Git object batches and immutable reuse.

## Impact

Scope covers the autonomous reviewer package, its mechanical version companions and focused review fixtures. The package moves from 0.37.3 to 0.37.4 with its bundle version bumped. Delivery scripts and the CI workflow are outside scope. Client interfaces, required dependencies, existing approval policy, live reviewer launches and installed profiles are outside scope.

The current dispatch authorizes one local planning commit. The Supervisor must authorize implementation separately after charter-v1 review. Publication and integration require their own authority.
