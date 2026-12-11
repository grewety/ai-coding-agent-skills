---
metadata_version: 1
artifact: proposal
change: harden-remaining-script-recursive-cleanup-retries-and-deduplicate-agent-setup-01m9j57xtyjeynyhnw71g1d08w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/611
---

## Why

Transient filesystem errors can interrupt recursive cleanup, especially on
Windows. The agent setup fixture also nests synchronous retries inside its
asynchronous retry loop, extending the delay and blocking the event loop.

## What Changes

- Add bounded retries to the six remaining script cleanup calls while
  preserving each call's existing force behavior.
- Use asynchronous removal inside the Windows agent setup fixture's existing
  retry loop.
- Run the scoped tests and local gates and record the result in one local
  commit. The Supervisor owns independent review and publication.

## Capabilities

This maintenance change uses `skip_specs: true` and preserves the existing CLI
interfaces and test inventory.
