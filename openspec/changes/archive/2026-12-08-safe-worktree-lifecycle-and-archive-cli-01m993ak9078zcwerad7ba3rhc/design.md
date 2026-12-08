---
metadata_version: 1
artifact: design
change: safe-worktree-lifecycle-and-archive-cli-01m993ak9078zcwerad7ba3rhc
---

## Context

The primary checkout owns shared dependencies. A linked checkout can use a directory symlink on POSIX or a junction on Windows. OpenSpec promotes current specs from delta specs, which omit frontmatter by repository policy.

## Goals / Non-Goals

Provide explicit local commands with JSON output, verify the Git and filesystem boundaries before mutation, and preserve the distribution package inventory. Publication, integration, and archive PR creation remain separate operations.

## Decisions

- Require a clean primary checkout to create a worktree and a clean, registered linked checkout to retire it. Check the dependency link target and remove the link non-recursively before invoking ordinary Git removal. Refuse other links inside the retiring checkout because Git removes its directory tree.
- Use the existing local `origin/main` tracking ref for optional fast-forward, with `--skip-ff` for offline operation. Use Git's merged-branch deletion by default and require an explicit force flag to discard an unmerged branch.
- Compare archive output with Git HEAD and the working index. Add identity-only frontmatter and a purpose where needed on newly promoted current specs, including when OpenSpec generates a purpose placeholder. Check the byte cap and run strict native validation plus repository metadata validation. Reject out-of-scope changes before native archive and after every archive call.
- Failures leave any completed Git or OpenSpec steps visible for inspection. There is no implicit force cleanup or rollback of archive output.
