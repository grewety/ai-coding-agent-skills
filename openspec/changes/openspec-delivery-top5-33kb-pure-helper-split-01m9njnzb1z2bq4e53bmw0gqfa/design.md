---
metadata_version: 1
artifact: design
change: openspec-delivery-top5-33kb-pure-helper-split-01m9njnzb1z2bq4e53bmw0gqfa
---

## Decisions

Keep Git, filesystem access and process checks in their existing callers. Move policy parsing and delegated authority checks into delivery control, guard argument parsing into the workspace module and sync offer evaluation into operator status. Preserve existing entry points with direct ESM re-exports.

## Verification

Exercise accepted and rejected inputs, compare export identity, and check package size, new dependency edges and added lines for I/O. Run the ten scoped suites, strict validation, issue validation, build and candidate checks.
