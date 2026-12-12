---
metadata_version: 1
artifact: design
change: worktree-retire-win-retry-and-metadata-error-guard-01m9n4gdrfc05zjjv6725h2kef
---

## Decisions

Retain a snapshot of the verified checkout during the existing link inspection. Exclude dependencies handled separately. Retry transient errors after 50, 100, 200 and 400 ms. Each retry checks registration and directory identity again. Registered checkouts must still match the branch and pass the clean check.

After deregistration, accept only surviving entries from the snapshot. Check identities and file metadata before removing entries child first. Nonrecursive directory removal protects newly arrived files. Keep this recovery local to one invocation so an unregistered path supplied later never authorizes deletion. Exhaustion reports the path, operation, attempt count and final cause.

Keep optional missing-file handling and the UTF-8 diagnostic. Use the thrown value's message when available and otherwise convert it to text. Preserve the cause and any code.

## Verification

Use isolated Git repositories with injected removal failures and delays. Simulate deregistration by temporarily moving the fixture checkout and pruning its registration. Exercise replacement paths, new files, permanent failures, retry limits and metadata failures without relying on lock timing.
