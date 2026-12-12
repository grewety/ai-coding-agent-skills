---
metadata_version: 1
artifact: design
change: delivery-top-scripts-pure-helper-split-01m9n8mj9df8k1wja221hvc73c
---

## Context

The evidence CLI combines GitHub reads with response validation. Archive and external verification also mix decisions with side effects.

## Decisions

Keep command execution and storage in the existing scripts. Group PR readback checks with delivery status, protected decisions with operator status, and spec promotion with archive guards. Preserve public bindings through re-exports.

## Verification

Exercise valid and rejected inputs, check binding identity and inspect the script diff for new sinks. Require each source and destination below 34,000 bytes, the targeted shard, strict OpenSpec and metadata validation, a distribution build and a clean candidate report.
