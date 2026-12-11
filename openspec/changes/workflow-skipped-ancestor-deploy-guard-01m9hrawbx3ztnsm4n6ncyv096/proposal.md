---
metadata_version: 1
artifact: proposal
change: workflow-skipped-ancestor-deploy-guard-01m9hrawbx3ztnsm4n6ncyv096
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/569
---

## Why

Wave 71 review caught a Pages deployment regression. On a main-branch push,
`check_dispatch` is skipped and `build` can still succeed. GitHub Actions can
then skip `deploy` if its condition relies on implicit `success()`.

## What Changes

Check every workflow's job graph in the existing workflow-hardening suite.
Require jobs downstream of a skipped-ancestor bypass to use a status function
that permits skips and check the affected direct dependency results. A job can
also opt into status-only handling with standalone `always()` or `failure()`.
The guard flags `success()` in downstream conditions. Exercise the Pages
regression and multi-hop graphs offline in under one second with the existing
YAML dependency.

## Capabilities

This test-only change uses `skip_specs: true`.

## Impact

The Driver owns local verification and one candidate commit. The Supervisor
owns independent review and GitHub publication. Workflow edits and new test
files are outside this phase's scope.
