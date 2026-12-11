---
metadata_version: 1
artifact: proposal
change: workflow-guard-grouped-negation-and-cancelled-override-fixtures-01m9hv03fd3z6tq23vrjszzm60
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/576
---

## Why

The workflow guard can classify a status call inside a negated group as
positive. The existing fixtures also leave a gap for intermediate jobs that
use a positive `cancelled()` call in a condition that can run on a push.

## What Changes

- Track effective status call polarity through nested negated groups.
- Exercise grouped conditions, quoted status text, and downstream detection
  after an intermediate cancellation override in the existing offline suite.

## Capabilities

Local test tooling only. The change uses `skip_specs: true`.

## Impact

The change covers the workflow-hardening suite and these OpenSpec artifacts.
The Driver owns local verification and one candidate commit. The Supervisor
owns independent review and publication.
