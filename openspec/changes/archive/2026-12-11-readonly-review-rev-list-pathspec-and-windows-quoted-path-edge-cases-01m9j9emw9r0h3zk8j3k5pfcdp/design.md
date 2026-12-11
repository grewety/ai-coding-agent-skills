---
metadata_version: 1
artifact: design
change: readonly-review-rev-list-pathspec-and-windows-quoted-path-edge-cases-01m9j9emw9r0h3zk8j3k5pfcdp
---
## Git revision arguments

End revision-only `rev-list`, `diff`, and `ls-tree` arguments with `--` where Git accepts a pathspec. Keep the existing object and ancestry command syntax for `rev-parse --verify`, `cat-file`, and `merge-base --is-ancestor`.

## Refresh child search path

On Windows, split `PATH` at unquoted semicolons and remove matched quotes before checking absolute and canonical paths. Discard an unfinished quoted entry through the end of the input because its separators are ambiguous. Requote accepted entries that contain a literal semicolon when serializing the child environment. POSIX splitting keeps quotes literal. Both platforms use the existing repository and Git metadata exclusions.
