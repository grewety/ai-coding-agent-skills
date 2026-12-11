---
metadata_version: 1
artifact: proposal
change: pr-watch-transient-http-retry-resilience-01m9jmppce774hf9xzk730r43j
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/658
---

## Why

A brief GitHub gateway or transport failure aborts an otherwise healthy pull
request watch before it can verify checks and review threads.

## What Changes

- Retry up to two consecutive transient poll failures within the existing deadline.
- Clear the retry count after a successful poll. Return an unverified result when
  the third consecutive failure occurs or the deadline expires during retries.
- Fail immediately on permanent read errors and preserve exact-head and
  `--settle-all` behavior.

## Capabilities

This correction to the existing PR watch uses `skip_specs: true`.

## Impact

The delivery skill and its existing PR watch tests change. Watching remains
read-only and uses the existing JSON fields.
