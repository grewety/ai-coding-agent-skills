---
metadata_version: 1
artifact: design
change: air-top4-33kb-pure-helper-split-01m9nh0jg3sz32fv6s9rp7p3a1
---

## Context

The review inventory parsers in run-implementer.mjs load independently of the worker runtime. They currently import schema primitives from review-schemas.mjs.

## Decisions

Move those primitives alongside the parsers before importing them from the schema module. This keeps static dependencies acyclic. Keep artifact path validation distinct from review export validation. Retain the original module exports and leave filesystem access, process execution and publication with their existing owners.

## Risks and verification

Check binding mismatches, session reuse, unsafe exports, reviewer writes and incomplete inventories with direct tests. Verify function identity, the 44-file package, byte sizes below 33,000 and the absence of added filesystem or process calls.
