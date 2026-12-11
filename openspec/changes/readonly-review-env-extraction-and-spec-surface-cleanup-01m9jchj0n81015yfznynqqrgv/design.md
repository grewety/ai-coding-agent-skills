---
metadata_version: 1
artifact: design
change: readonly-review-env-extraction-and-spec-surface-cleanup-01m9jchj0n81015yfznynqqrgv
---

## Design

The environment module owns default refresh preparation, lexical and canonical path exclusion, and the bounded child lifecycle. The runner retains credential reads, refresh deadlines, and review orchestration. It reports fixed refresh guidance and the child output stays discarded.

On Windows, semicolons delimit PATH entries outside quotes. An unmatched quote makes the remaining boundaries ambiguous, so parsing discards the unfinished entry through the end of PATH. POSIX treats quotes literally.

Inject only the ancestry Git read for the cross-platform argument assertion. A second dry run uses real Git to exercise the same range in a worktree whose combined pathname would exceed Windows MAX_PATH.
