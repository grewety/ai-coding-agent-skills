---
metadata_version: 1
artifact: proposal
change: harden-supervisor-core-dir-1372113107-01mapn3h6ebg48v5f83f5ypate
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1012
---

## Why

Aikido finding 1372113107 identified a caller-supplied Windows Core directory that the supervisor resolves once and then reuses by name. POSIX also hashes a bounded prefix without checking the full spawn file size.

## What Changes

Share canonical path checks, verify Windows directory identity at each control read and settlement publication, and require complete, bounded POSIX spawn records.

## Capabilities

### Modified Capabilities

- `exclusive-worker-runtime` requires consistent supervisor directory and intent validation.

## Impact

Update the packaged Python supervisor, offline runtime tests and reviewer distribution pins. Keep existing launch protocols and per-host record locations.
