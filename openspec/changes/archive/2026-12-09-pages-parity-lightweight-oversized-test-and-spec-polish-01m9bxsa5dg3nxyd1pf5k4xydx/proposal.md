---
metadata_version: 1
artifact: proposal
change: pages-parity-lightweight-oversized-test-and-spec-polish-01m9bxsa5dg3nxyd1pf5k4xydx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/386
---
## Why

The Pages parity oversized-file test can reserve over 100 MiB of temporary disk space. Two Wave 32 archive review advisories also identified inconsistent scenario wording.

## What Changes

- Allow callers of the Pages parity API to select a smaller file size limit and exercise guarded oversized rejection with a 17-byte fixture.
- Align the issue approval and baseline initialization scenario wording with the surrounding requirements.

## Capabilities

- `ci-supply-chain`
- `openspec-integration`
- `delivery-wiki`

## Impact

The Pages parity CLI retains its 100 MiB per-file limit. The Driver prepares the local candidate and handover. The Supervisor owns independent review and publication.
