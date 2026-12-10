---
metadata_version: 1
artifact: design
change: wiki-script-headroom-and-intake-hardening-01m9g2bhj5khf0v8bvhc6jt51e
---

## Runtime headroom

Move argument parsing, help dispatch, and Markdown helpers to the existing
wiki help module. Brief dependency and change ID parsing live with the brief
helpers. Lease terms and record construction live alongside lease validation.
Keep the scaffold inventory and baseline canonicalization in the scaffold
support module. Preserve public exports and the existing 38-file package,
including historical runtime inventories.

## Intake verification

Take GraphQL snapshots before and after the per-issue REST reads and compare
title, body, lastEditedAt, and state. The REST issue corroborates title, body,
and state. GraphQL supplies the last edit timestamp. Comment activity can
advance the general update timestamp independently of the canonical revision.
Verify both snapshots for tracked closed issues as well.

Limit the open listing to ten pages of 100 REST rows. A full tenth page leaves
completeness uncertain and aborts the pass before any brief writes. Filter out
pull requests and retain independent reads for tracked issues.

A `/wave-approve` comment requires the pinned numeric user ID and login and
an `author_association` of `OWNER`, `MEMBER`, or `COLLABORATOR`.
A `wave:approved` or `wave:hold` label event requires the pinned numeric actor
ID and login. When the event or actor supplies `author_association`, every
supplied value must be in the same allowlist. GitHub's timeline `labeled` event
omits that field. Applying labels requires repository triage or collaborator
permission.

Keep canonical body hashing, sanitized excerpts and quarantine checks. In the
active lanes, wiki validation requires a source pin for slugs reserved for
GitHub issue intake. Manual briefs may reference GitHub issues without a pin.
