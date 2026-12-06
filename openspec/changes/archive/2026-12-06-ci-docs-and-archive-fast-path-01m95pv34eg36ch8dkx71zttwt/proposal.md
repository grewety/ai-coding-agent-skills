---
metadata_version: 1
artifact: proposal
change: ci-docs-and-archive-fast-path-01m95pv34eg36ch8dkx71zttwt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/242
---
# Proposal

## Why

OpenSpec archive and documentation pull requests currently wait for the full three-OS verification matrix. The target is to reduce their reported 20–30 minute verification time to approximately 1–2 minutes by running the checks relevant to these changes on Ubuntu.

## What Changes

- Route nonempty pull-request diffs confined to the explicit documentation and OpenSpec allowlist to strict OpenSpec validation, offline checks and a distribution build.
- Route every other pull request and every main push to the existing native matrix. Preserve the required `verify` check, workflow triggers, concurrency and read-only permissions.
- Exercise the workflow's classifier and aggregate gate offline, including fallback and failure cases.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ci-supply-chain` adds path-based verification routing and updates the aggregate verification contract.

## Impact

Implementation scope is `.github/workflows/ci.yml`, `.github/AGENTS.md`, `tests/ci-supply-chain.test.mjs`, and this change directory. CI uses the project's pinned OpenSpec 2.3.0 CLI for the Ubuntu checks. Existing package manifests, native fixture coverage, Pages deployment, release workflows and branch protection settings are outside this change.

Phase 1 authorizes the planning artifacts, validation and a local plan commit. Implementation requires Supervisor approval after charter-v1 review. Publication, integration, spec promotion outside the allowed paths and archive closeout require separate authority.
