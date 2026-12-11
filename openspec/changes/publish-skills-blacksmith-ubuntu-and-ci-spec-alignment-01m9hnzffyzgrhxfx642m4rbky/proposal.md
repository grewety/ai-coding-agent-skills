---
metadata_version: 1
artifact: proposal
change: publish-skills-blacksmith-ubuntu-and-ci-spec-alignment-01m9hnzffyzgrhxfx642m4rbky
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/560
---

## Why

The GitHub-hosted Pages build adds about three and a half minutes to main closeout. Using the same Blacksmith Ubuntu runner as native verification targets about two minutes of savings. The manual benchmark workload scenario also needs to reflect the managed-provider admission rule added in PR #557.

## What Changes

- Route eligible upstream Pages builds to Blacksmith Ubuntu while keeping the GitHub-hosted fallback and deployment.
- Verify exact main-ref eligibility for manual Pages dispatches before allocating a build runner.
- Align the benchmark workload scenario with the existing restriction on managed dispatches.

## Capabilities

### Modified Capabilities

- `ci-supply-chain` defines Pages runner selection and clarifies the managed benchmark workload scenario.

## Impact

Updates the Pages workflow, its contributor contract and the existing offline workflow tests. The change leaves the benchmark workflow and the published package format unchanged.
