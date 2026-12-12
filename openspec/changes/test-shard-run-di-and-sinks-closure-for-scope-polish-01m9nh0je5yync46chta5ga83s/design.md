---
metadata_version: 1
artifact: design
change: test-shard-run-di-and-sinks-closure-for-scope-polish-01m9nh0je5yync46chta5ga83s
---

## Context

The analyzer indexes declarations before resolving calls. Source order alone cannot determine when a closure runs. Linux worker setup also depends on host executables and private scratch directories.

## Decisions

Track function boundaries during lookup and retain declaration order checks within a function. Give loop heads and catch parameters a temporary lexical scope while preserving function ownership for var.

Separate Linux preparation and cleanup from dispatch. Inject host facts and launch dependencies in tests so the actual environment filter and caller hook run without creating Linux fixtures.

## Risks

Token analysis cannot infer invocation order. Retain the added-line filter and test both shadowed calls and calls after scope exit. Keep native fallback and private scratch cleanup in the production path.
