---
metadata_version: 1
artifact: design
change: wave-drift-265cb3573c9dd67cf893-01maqtbb000jn6qb608dq4m18y
---

# Design

## Context

`briefNew` in `wiki-briefs.mjs` accepts later, parked and contributed. It calls `briefTemplate` in `wiki-transition.mjs` before applying submission or manual intake evidence. The template already sets the identity, lane, optional owner, issue, spec scope, status and UTC date. The starter in `templates/change-brief.md` illustrates the missing lifecycle fields for a ready Now brief.

## Goals / Non-Goals

Give every fresh file a complete header before any subsequent edit or move. Keep Now and Next reachable through existing transitions. Leave existing vaults, the starter, checker, spec and Supervisor unchanged.

## Decisions

Set the defaults once in `briefTemplate` so direct callers and CLI creation agree. Follow the starter with `stage: brief`, `prs: []`, `next_action: Confirm planning authority` and `worktree_head: null`. The wiki parser reads the empty PR list as the scalar string `[]`. Verify that representation and distinguish explicit nulls from missing keys.

Keep `status: brief` for Later and Parked. Copying the starter's ready status would imply premature readiness. For Contributed, preserve the validated upstream PR, commit, date, `status: contributed` and `depends_on: none`. Keep the upstream PR separate from local PRs. Use the existing monitoring guidance for the contributed next action if a lane override is needed. Avoid a second file write.

## Risks / Trade-offs

- The scalar checks in `wiki-check.mjs` allow absent fields. Extend existing tests in `tests/delivery-operations-briefs.test.mjs` to count each required key once in the header and assert parsed values, including the formatted title, filename identity, lane and UTC date. Exercise the direct template and real CLI output before fixture edits. Use valid synthetic submission evidence and a clean vault for strict checks. Retain negative contribution tests.
- Later fixture edits that append lifecycle keys could produce duplicates. Replace existing values in affected fixtures and keep exact key checks. Reuse test blocks to preserve shard and duration inventories.
- Shared version pins can drift during parallel work. Check current pins against the approved base, preserve the sibling Supervisor version and stop for conflicting changes. Verify the affected suites, contributor size and all contract gates before local completion.
