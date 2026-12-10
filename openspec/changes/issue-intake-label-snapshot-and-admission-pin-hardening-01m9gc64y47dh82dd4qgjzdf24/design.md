---
metadata_version: 1
artifact: design
change: issue-intake-label-snapshot-and-admission-pin-hardening-01m9gc64y47dh82dd4qgjzdf24
---

## Live issue revision

Fetch the first 100 labels and their total count in each GraphQL revision
snapshot. Reject missing, malformed, duplicate or incomplete label data.
Compare sorted label names across the snapshots and corroborate them with the
REST issue's labels. Continue comparing title, body, last edit timestamp and
state. Comment activity may advance the general update timestamp.

## Admission

When the source hash field is absent, reject slugs reserved for intake with
`issue-approval-missing-pin` before any live lookup. Other unpinned briefs
remain eligible under the existing rules. Briefs with a source hash continue
through the existing live approval checks.
