---
metadata_version: 1
artifact: proposal
change: fix-gate-capture-bash-provenance-and-sandbox-mount-parity-01m9hh86yzwgy1kkhqxm1xdknz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/548
---

## Why

The Wave 68 benchmarks exposed failed npm and OpenSpec gate captures on Windows Git Bash and false mount-overlap rejections for the AgY fixture on Avrea Linux.

## What Changes

- Resolve Windows gate shims with the environment names supplied by Git Bash and PowerShell.
- Support private scratch paths under Linux shared memory while preserving AgY mount and protected-state checks.
- Add regression coverage to the existing suites. The existing specifications already describe the required behavior.
