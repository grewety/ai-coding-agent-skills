---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-preamble-optins-and-w103-r1-polish-01m9mk2a50sep1dxx6axrebt9d
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/788
---

# Keep normative switch approvals in the delta

## Why

The SHALL conversion in #783 needs explicit approval for each keyword switch. Approvals in requirement statements survive archive and leave obsolete comments in current specs.

## What Changes

Allow a named switch in the delta preamble. Resolve the two review findings from #784 by simplifying shared name detection and keeping separate diagnostics and approvals for scenarios distinguished by comments.

## Impact

Only the repository lint and its regression tests change. Projection, current specs, CLI output structure and package contents stay unchanged.
