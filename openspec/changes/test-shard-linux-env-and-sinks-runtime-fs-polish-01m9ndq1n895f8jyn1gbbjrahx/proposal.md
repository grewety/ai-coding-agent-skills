---
metadata_version: 1
artifact: proposal
change: test-shard-linux-env-and-sinks-runtime-fs-polish-01m9ndq1n895f8jyn1gbbjrahx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/847
---

## Why

Linux parallel workers bypass the child environment hook. Mistyped filenames can trigger a read of every suite, yet valid helper hints miss re-exports and dynamic imports. The candidate check misses aliases from runtime filesystem namespaces and treats unrelated nested properties as filesystem methods.

## What Changes

- Apply the hook after filtering inherited variables in both worker paths.
- Look up covering suites only for existing helper files and recognize literal module references.
- Follow runtime filesystem declarations and restrict nested binding traversal to promises and default.

## Impact

These are local tooling corrections with no capability or CLI syntax changes. Existing suite selection, worker isolation and added-line enforcement remain in place. The Operator authorized local tests, a branch commit and handover for issue #847. Review and publication stay with the Supervisor.
