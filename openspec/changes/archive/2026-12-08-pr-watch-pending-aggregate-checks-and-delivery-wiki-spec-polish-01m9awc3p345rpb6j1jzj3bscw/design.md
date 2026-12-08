---
metadata_version: 1
artifact: design
change: pr-watch-pending-aggregate-checks-and-delivery-wiki-spec-polish-01m9awc3p345rpb6j1jzj3bscw
---

## Decisions

In `--settle-all` mode, allow a required name to be absent while the validated exact-head inventory contains a pending check. Reevaluate the inventory on every observation within the original deadline. Multiple matches for a required name return `unverified` immediately. Preserve the required-only watcher's existing identity and settlement rules.

The Supervisor snapshot is a read-only observation. Use the provider's merge state and observed active jobs to classify snapshots, and validate uniqueness for reported required names before classifying. The bounded watcher uses its explicit required-check inventory.

Apply the specification edits as deltas. Keep the projected delivery wiki spec within 34,000 bytes and retain package and script headroom.

## Verification

Run the seven targeted test files, distribution build, strict OpenSpec validation, issue metadata validation and the candidate gate against `origin/main`. Record the resulting clean candidate for Supervisor review.
