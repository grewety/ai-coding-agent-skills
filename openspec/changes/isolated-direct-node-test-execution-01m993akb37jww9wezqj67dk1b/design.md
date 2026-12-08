---
metadata_version: 1
artifact: design
change: isolated-direct-node-test-execution-01m993akb37jww9wezqj67dk1b
---

## Context

Direct Node test execution inherits host temp and home settings. POSIX temporary directories are owner-only by default. Windows fixtures must provision an explicit owner-only ACL before creating ledger files. Grok's ambient configuration check walks physical ancestors through the volume root, beyond any synthetic home or Git root.

## Goals / Non-Goals

- Make private fixture storage and synthetic discovery independent of the test launcher and host profile.
- Preserve real ACL checks, native reviewer execution, and production configuration discovery.

## Decisions

- Use the existing native private directory creator from a test helper. Keep test cleanup tied to fixture ownership and resolve the temp location at creation time.
- For in-process synthetic Grok commands, intercept only Grok directory probes above the owned fixture root. Keep fixture-local discovery and other filesystem operations real. Retain regular production behavior for native CLI processes.
- Reproduce both conditions in tests and run the Windows direct suites, strict OpenSpec validation, metadata validation, the candidate check, and the distribution build.
