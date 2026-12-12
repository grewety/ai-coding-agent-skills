---
metadata_version: 1
artifact: proposal
change: check-candidate-sink-module-split-and-full-span-sast-01m9nabn1fnth4cr6brszxmn5x
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/837
---

## Why

The local candidate gate misses packaged filesystem calls when a write uses a direct binding, an open uses a destructured alias, or only a later argument changes. Keeping the scanner inside the gate also makes the CLI harder to maintain.

## What Changes

- Extract the script sink check and preserve the existing lint export.
- Fail added dynamic opens and writes across the complete call while preserving baseline and safe argument handling.
- Correct the Windows removal comment to describe the limit of the identity checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This change covers internal repository checks and a comment only.

## Impact

The affected files are the candidate scripts, the worktree lifecycle comment and candidate regression tests. Distributed skills and public contracts stay unchanged.
