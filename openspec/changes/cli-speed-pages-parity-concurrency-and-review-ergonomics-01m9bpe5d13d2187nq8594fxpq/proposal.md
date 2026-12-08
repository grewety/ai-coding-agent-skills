---
metadata_version: 1
artifact: proposal
change: cli-speed-pages-parity-concurrency-and-review-ergonomics-01m9bpe5d13d2187nq8594fxpq
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/375
---
## Why

Pages parity checks fetch files serially. Candidate reports redirected from PowerShell can include a UTF-8 BOM, and the OAuth refresh hint can end the session too early. The integration spec also needs room for future changes.

## What Changes

- Bound concurrent Pages requests while preserving retries and deterministic failure reports.
- Write candidate JSON atomically on request, accept one leading BOM in review input, and update the OAuth refresh hint.
- Compact integration scenarios and name both pull requests and main pushes in the focused verification requirement.

## Capabilities

### Modified Capabilities

- `ci-supply-chain` covers concurrent Pages parity and names both focused verification routes.
- `openspec-integration` compacts scenario prose.
- `worktree-readonly-review` updates the expired OAuth refresh guidance.

## Impact

Repository CLI scripts, their targeted tests, and active OpenSpec deltas change. The Supervisor owns independent review and publication.
