---
metadata_version: 1
artifact: design
change: harden-remaining-two-site-and-one-site-tempdir-cleanup-retries-01m9j0yqpdyw040zkrjwt8gvd5
---

## Context

The affected suites remove directories with Node's recursive `rm` and `rmSync` APIs. Transient filesystem errors can interrupt those removals on macOS APFS and Windows.

## Decisions

- Set `maxRetries: 6` and `retryDelay: 50` directly on each assigned call so Node handles transient errors with bounded backoff.
- Keep existing `force` settings so the behavior for absent paths stays consistent. The two recursive removals used to replace source directories with symlinks in the Claude packaging test are part of fixture construction and retain their existing options.

## Verification

Run the affected suites and OpenSpec checks, build the distribution, and check the candidate against `origin/main`.
