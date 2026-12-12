---
metadata_version: 1
artifact: proposal
change: root-scripts-top2-33kb-pure-helper-split-01m9nmnxag2jgnekqsg6rwtjh3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/867
---

## Why

The local installer and worktree lifecycle scripts both exceed 33,000 bytes. Separating pure calculations makes their input and output contracts testable without running an installation or changing a checkout.

## What Changes

- Extract pure helpers into a sibling module for each command.
- Preserve command output, exit behavior and existing exports.
- Exercise the helpers directly and verify the script sizes and added lines.

## Impact

Only internal organization changes. No capability or specification changes are required.
