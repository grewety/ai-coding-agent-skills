---
metadata_version: 1
artifact: design
change: ci-efficiency-and-security-scanner-reliability-01m92hftve4qtptd0c239q9d3n
---

# Design

## Context

The workflow currently enables both unrestricted pushes and pull requests. Its `verify` job uses the combined result of the three-runner matrix. The scanner loads a file from the selected checkout by filename, which does not make the checkout root available for absolute sibling imports.

## Decisions

- Keep `pull_request` unfiltered and restrict `push` to `main`. Use a workflow-level concurrency group that combines workflow identity with the PR ref for pull requests. Give main pushes their own group per run using the run ID. GitHub can replace a pending run in a shared group even when cancellation of in-progress runs is disabled. A per-run main key preserves pending post-merge runs too. Use `${{ github.ref != 'refs/heads/main' }}` for `cancel-in-progress`.
- Keep the required job ID and check name `verify`, its dependency on the native matrix, its always-run condition, and its success check on the aggregate native result. Reuse the YAML test suite to inspect the trigger and group expressions, runner commands, effective permissions, and aggregate check. Continue running its existing action pin and checkout credential assertions.
- Resolve the trusted Hermes root before constructing the guard file path. During scanner loading, put that root first on the import path without adding a duplicate and scope the `tools` package search to the selected checkout. Bind the package to the selected `tools` directory even when it is a namespace package. Isolate cached `tools` and `tools.*` modules from the scan, keep the same scope for any lazy scanner imports, and restore the original import state on success or failure. Fail closed if a selected dependency is missing or its origin cannot be verified. Preserve the existing JSON failure reporting.
- Exercise both checkout selectors with an isolated CLI subprocess, a temporary endpoint, and unset or empty `PYTHONPATH`. Make scan success depend on a value supplied by the selected sibling module. Also exercise two distinguishable trusted fixtures in one process with a conflicting ambient package or preloaded module. In one fixture, import the helper for the first time inside `scan_skill` and assert that the selected checkout's value determines the result. Repeat with the selected helper absent while the ambient helper remains available. Require failure, restoration of the caller's import state after both outcomes, and a nonzero CLI exit for the missing selected dependency.

## Risks and verification

The workflow changes verification scheduling, so preserve the current check identity and all existing protection settings. The YAML assertions provide offline evidence for the configuration. Actual scheduling is observable on a later authorized GitHub run. Use the synthetic scanner fixture for the import regression and retain the real Hermes inventory scan and negative controls as the trusted local release gate. The checkout selection does not change the scanner's findings, verdict, or installation policy.
