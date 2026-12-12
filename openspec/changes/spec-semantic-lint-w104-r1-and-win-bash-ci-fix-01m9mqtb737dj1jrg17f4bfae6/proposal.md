---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-w104-r1-and-win-bash-ci-fix-01m9mqtb737dj1jrg17f4bfae6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/794
---

## Why

Comment edits can make scenario comparisons ambiguous, and sample comments in code can authorize a normative switch. Windows workflow tests can also launch a WSL stub when Git Bash is available.

## What Changes

- Report ambiguous scenario renames and ignore indented and HTML preformatted examples in delta preambles.
- Run shell fixtures with Git for Windows Bash on Windows.
- Cover the lint cases in the existing metadata suite.

## Impact

Only the local lint helper and test harness change. No current specification or shipped skill changes are needed.
