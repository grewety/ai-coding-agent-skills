---
metadata_version: 1
artifact: design
change: test-shard-win-sh-path-and-sinks-nested-destructuring-01m9nc59nhcehqkt05dmdqptcb
---

## Context

The native fixture runner filters the inherited environment before launching Node. The candidate gate already tokenizes scripts and tracks filesystem imports.

## Decisions

- Pass a child environment transform into the native runner after filtering. Preserve the existing PATH key spelling and search order. Probe Git-relative locations only if the shell is missing.
- On a selection error, inspect registered suites for direct relative imports using bounded reads. Never load the requested helper or run a suggested suite automatically.
- Walk nested object bindings using the existing token boundaries. Accept filesystem imports and direct module loads, including promises access. Keep the existing added-line and literal argument checks.

## Limitations

Import hints are best effort. The sink check tracks names lexically and does not resolve runtime values or function-local shadowing.
