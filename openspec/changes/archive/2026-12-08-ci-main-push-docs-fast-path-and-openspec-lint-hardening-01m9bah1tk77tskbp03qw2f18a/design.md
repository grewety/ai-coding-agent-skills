---
metadata_version: 1
artifact: design
change: ci-main-push-docs-fast-path-and-openspec-lint-hardening-01m9bah1tk77tskbp03qw2f18a
---
## Decisions

- Fetch full history for classification. Keep the existing pull-request merge-base calculation. For main pushes, verify the checked-out event commit and its ancestry from the event's previous SHA, then compare the two trees with the existing NUL-delimited allowlist.
- Recognize malformed scenario prefixes case-insensitively outside fenced blocks. Keep archived deltas outside the bullet check.
- Check current file coverage against both calibrated inventories and retain the synthetic unmeasured-file fallback. Use a 360-second macOS two-lane guard for the approximately 338-second estimate. Hosted targets still require measurements.
- Restore PATH first in the fixture teardown and retry Windows cleanup only for transient filesystem codes within a fixed stepped budget.

## Verification

Run the four affected test suites, both strict OpenSpec checks and the candidate gate against local `origin/main`. Prepare the clean commit and handover for Supervisor review.
