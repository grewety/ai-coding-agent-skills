---
metadata_version: 1
artifact: design
change: worktree-copy-witness-cleanup-and-dangling-link-coverage-01m9ctcd2mwb8ysgq7mf32wvk8
---

## Decisions

- Use the same primary YAML manifest witness for link and copy retirement. Capture it before any removal and compare it after the Git retirement steps. A missing primary dependency directory remains valid if absent at both checks.
- Keep staging inside the verified worktree. On failure, remove the owned staging directory when safe, preserve the original error, and identify the created checkout and branch. Report any cleanup failure with the affected path.
- Validate creation links against the source dependency directory. During retirement, allow links under the local dependency directory to resolve anywhere inside the verified worktree. Unlink those entries before recursive removal. Dangling and escaping links fail preflight.
- Use directory junctions on Windows and directory symlinks on POSIX for containment fixtures.
