---
metadata_version: 1
artifact: proposal
change: w110-r3-sast-append-write-and-contract-precision-polish-01m9n36fzafpnw470wbejv67dt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/822
---

## Why

New append and stream writes can escape candidate checks in existing root scripts. Rounded comparisons can accept inaccurate script limits, and metadata read failures can lose their original diagnostic context.

## What Changes

Check added dynamic paths for every recognized root filesystem method, compare byte limits exactly and preserve the cause of path-qualified metadata errors.

## Impact

Only local repository checks and their regression fixtures change. Existing package behavior and current specifications remain unchanged.
