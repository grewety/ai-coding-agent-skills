---
metadata_version: 1
artifact: proposal
change: contained-review-spec-headroom-and-pr-watch-cleanup-01m9bah1wn1vhs53ffgd9hk38a
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/371
---
## Why

The contained review specification is close to its size cap. Wave 29 review also identified ambiguous runner-outage handling and wording that obscures a few Supervisor responsibilities.

## What Changes

- Recover contained review specification headroom by shortening scenario prose while retaining requirements and scenarios.
- Make the PR snapshot deny rerun advice when terminal checks or runner annotations leave a failure unexplained. Preserve definitive CI failure, review thread and active check precedence.
- Restore Windows Herdr ownership and Supervisor closeout qualifiers in the supervision specification.
- Publish the new Supervisor and delivery operations bundle versions in the repository's packaging metadata, documentation and tests.

## Capabilities

- `contained-independent-review`
- `pr-watch-snapshot`
- `release-train-supervision`

## Impact

Existing commands and snapshot states remain compatible. The Driver owns the local candidate, five targeted gates and atomic handover. The Supervisor owns independent review and publication. Current specs and archived records stay at their existing paths and contents during local delivery.
