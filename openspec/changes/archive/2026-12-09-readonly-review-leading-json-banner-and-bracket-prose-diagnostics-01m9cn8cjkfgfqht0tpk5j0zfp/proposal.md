---
metadata_version: 1
artifact: proposal
change: readonly-review-leading-json-banner-and-bracket-prose-diagnostics-01m9cn8cjkfgfqht0tpk5j0zfp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/416
---

## Why

The worktree review CLI reports a generic JSON error for complete object-shaped log banners and some bracket-tagged log lines before a candidate report. The leading-output diagnostic tells operators how to generate a clean report.

## What Changes

- Diagnose a complete JSON object or a simple unquoted-key banner on its own before a valid report object.
- Diagnose bracket-tagged prose ending in a comma, opening bracket, or opening brace before a valid report object.
- Preserve strict JSON diagnostics for malformed containers and duplicate fields. The CLI continues to reject the whole input whenever a banner precedes the report.

## Capabilities

- `worktree-readonly-review`

## Impact

The change covers the candidate report diagnostic, its regression tests, and the worktree review delta. The Driver prepares one verified local commit for Supervisor review. Publication and integration are outside this phase.
