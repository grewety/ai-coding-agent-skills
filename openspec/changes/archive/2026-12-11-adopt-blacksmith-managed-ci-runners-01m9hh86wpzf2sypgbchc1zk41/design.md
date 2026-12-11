---
metadata_version: 1
artifact: design
change: adopt-blacksmith-managed-ci-runners-01m9hh86wpzf2sypgbchc1zk41
---

## Decisions

- Keep the focused allowlist and Git range checks. Use the canonical repository
  name and exact event or PR-head repository evidence to select Blacksmith
  only after classification establishes the comparison. A recoverable
  classification error emits the GitHub-hosted matrix.
- Store both matrices as fixed workflow-owned tables. The classifier receives
  event fields through the environment and emits the chosen table as JSON.
  A fully failed classifier without outputs prevents native scheduling and
  leaves the aggregate check failed. The aggregate still requires successful
  classification and exactly one successful verification route.
- Keep the native fixture scheduler, action pins and read-only permissions.
  Enable macOS timing on both runner labels. Each Windows benchmark phase
  records the native command exit status in the summary before propagating it.
- Treat the approximately two-minute, thirty-second duration as a target.
  Credit it only after comparable hosted measurements.

## Repository controls

The workflow's routing rules apply to this workflow definition. GitHub allows
fork PRs to propose changes to workflow files, so an absolute restriction on
paid execution for externally modified workflows also depends on runner-side
access or approval controls.
