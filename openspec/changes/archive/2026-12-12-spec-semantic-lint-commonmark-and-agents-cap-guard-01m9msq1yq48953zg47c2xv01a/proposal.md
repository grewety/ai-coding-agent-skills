---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-commonmark-and-agents-cap-guard-01m9msq1yq48953zg47c2xv01a
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/798
---

## Why

Outdated package limits in category instructions can mislead contributors even when the candidate gate enforces the current script limits. A code example after a Markdown heading or thematic break can also accidentally authorize a normative keyword switch.

## What Changes

Check documented limits during static candidate validation. Exclude indented preamble examples after ATX headings and thematic breaks from normative switch approvals.

## Impact

Only local validation scripts and their existing tests change. The distribution, current specs, candidate report format and exit codes stay unchanged. These corrections enforce existing rules and require no spec delta.
