---
metadata_version: 1
artifact: design
change: worktree-node-modules-guard-and-spec-headroom-01m9eyj6r20qs2wgrbv026w67b
---

## Context

Link and copy creation depend on the primary checkout's installed runtime
packages. Copied retirement owns local files and should remain possible during
primary dependency maintenance.

## Decisions

- Read the checked primary manifest through the existing bounded reader. Check
  runtime dependency manifests before adding a worktree and after any primary
  fast-forward. Existing manifestless checkouts need a nonempty dependency
  directory and a healthy YAML manifest if YAML is present.
- Retain the strict primary YAML witness for linked retirement. Copied
  retirement witnesses YAML when present and otherwise records the primary
  directory identity and entries, or its absence. Link containment and tracked
  path checks still precede copied-directory removal.
- Project both spec deltas in memory against the pinned base. Compare ordered
  requirement and scenario headings and record UTF-8 byte counts.

## Verification

| Capability | Pinned base | Projected after archive | Cap | Headroom | Exact heading parity |
| --- | ---: | ---: | ---: | ---: | --- |
| Release train supervision | 33,866 B | 29,994 B | 34,000 B | 4,006 B | 47 requirements, 101 scenarios |
| Delivery wiki | 35,356 B | 31,500 B | 36,000 B | 4,500 B | 42 requirements, 110 scenarios |

The projected requirement and scenario headings match the current specs in
order, with zero additions, removals, or renames.
