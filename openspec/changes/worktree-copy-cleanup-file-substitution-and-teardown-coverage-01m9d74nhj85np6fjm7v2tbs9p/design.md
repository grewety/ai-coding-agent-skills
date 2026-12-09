---
metadata_version: 1
artifact: design
change: worktree-copy-cleanup-file-substitution-and-teardown-coverage-01m9d74nhj85np6fjm7v2tbs9p
---
## Context

Copy retirement accepts a real directory at the dependency root. The CLI rejects a regular file there before removing any dependencies.

## Decisions

- Use the existing temporary Git fixture. Create a copied worktree, replace the local dependency directory with a regular file, and invoke the retirement CLI with explicit copy removal. Check the refusal, file type and contents, checked-out branch, and primary YAML manifest identity, modification time, and contents.
- Remove the displaced dependency copy in a `finally` block in the linked-root test. The copy sits within the fixture root.
- Carry the current requirement and its eight scenarios verbatim into the delta. Append a scenario for a regular file at the copied dependency root.
