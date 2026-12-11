---
metadata_version: 1
artifact: design
change: recursive-cleanup-cold-scan-speed-and-sast-guard-hardening-01m9jchj2qgrq5rpnavjbqrdzz
---

## Design

Validate each walked directory against its canonical path, then inventory regular files through directory entries. The reader validates repository-relative paths and checks containment before reading. Use no-follow flags when the host exposes them.

Reuse the filesystem sink tokenizer and its import resolution to identify direct reads of inline callback parameters. Apply this rule to scripts covered by the existing broader-check exemptions.

Send non-simple retry expressions through token analysis. Use repository-relative failure locations and filesystem error codes or fixed fallback reasons. Allow the candidate gate to inject a clock only for the cleanup scan.
