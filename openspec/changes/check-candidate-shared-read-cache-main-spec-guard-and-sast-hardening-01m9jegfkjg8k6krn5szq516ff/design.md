---
metadata_version: 1
artifact: design
change: check-candidate-shared-read-cache-main-spec-guard-and-sast-hardening-01m9jegfkjg8k6krn5szq516ff
---

## Source reads and timing

Use one cache of source bytes per candidate invocation, keyed by validated
repository-relative path. Reuse those bytes for recursive cleanup, package and
static-scope checks, sink checks and the export host-path probe. Preserve raw
bytes for export and decode them for textual analysis. Start the existing 100 ms
cleanup timer after source discovery and reads so it measures source analysis.

## Spec edit guard

Compare the selected Git base to working-tree paths and include untracked
files. For each changed active delta still present, look for a changed current
spec with the same capability. A move into the archive removes the active
postimage and an archived path cannot create a new active match.

## Lexical checks

Recognize parameter bindings in assigned and returned arrows, including
renamed destructuring, nested patterns and rest parameters. Preserve the
release manifest reader's existing literal-path calls. Reject unary and
sequence retry expressions during token analysis. Preserve known path-free
validation messages and errno codes in cleanup diagnostics.
