---
metadata_version: 1
artifact: proposal
change: wiki-script-headroom-and-intake-hardening-01m9g2bhj5khf0v8bvhc6jt51e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/515
---

## Why

Several wiki runtime scripts have little room for maintenance. Online intake
can also stop on comment-only activity, and a missing source pin can go
undetected in an active intake brief.

## What Changes

- Recover script headroom through helper extraction within the existing runtime.
- Bound open issue discovery and verify each issue's content revision and
  approval evidence.
- Require source pins for active intake briefs and update the wiki and bundle
  patch versions.

## Capabilities

`scope_specs: none`. These maintenance and validation corrections add no
capability spec deltas.

## Impact

The Driver verifies and commits the wiki runtime, OpenSpec artifacts, tests,
and release companions locally. The Supervisor owns subsequent review and delivery.
