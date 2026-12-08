---
metadata_version: 1
artifact: design
change: reviewer-script-byte-headroom-and-spec-trim-01m9ahkvaxbpqrrk59arnszfrh
---

## Context

The worktree and candidate reviewer entrypoints are close to 46,000 bytes.
Several supporting modules also need room, and adding files would consume
the package's remaining inventory headroom.

## Goals / Non-Goals

- Keep at most 42 packaged files, every script at or below 41,500 bytes, and the
  projected contained review spec at or below 34,500 bytes.
- Preserve CLI entrypoints, exports, native I/O, sealed evidence and shared
  delivery helper bytes. Keep CI scheduling, candidate tooling and unrelated
  specs out of scope.

## Decisions

- Group pure native stream parsing and receipt validation with the reviewer
  supervisor, and receipt assembly with the receipt helpers. Keep public
  exports available at their original module paths.
- Consolidate review request validation in the orchestration core, spend data
  checks in preflight, and interaction decisions with pane-state checks. Keep
  filesystem sinks in their original modules.
- Promote the spec changes through a delta. Use the existing Windows
  supervisor path helper in the Python fixture and preserve the reference anchors.

## Risks / Trade-offs

- Cross-module moves can expose initialization order and replay regressions.
  Exercise the affected CLI paths, sealed replay, Windows fixture and archives.
- Preserve the existing admission and failure cases when reducing spec prose.
