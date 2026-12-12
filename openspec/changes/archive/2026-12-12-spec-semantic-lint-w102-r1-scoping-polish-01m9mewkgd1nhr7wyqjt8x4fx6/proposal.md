---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-w102-r1-scoping-polish-01m9mewkgd1nhr7wyqjt8x4fx6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/784
---

## Why

A scenario comment can currently authorize a normative keyword change in the requirement statement. Inline HTML comments in headings can also prevent the linter from detecting when a requirement and a scenario share an annotation target.

## What Changes

- Scope `switch-normative` to the requirement statement.
- Normalize heading names for shared `drop-only` targets and enforce annotations in the affected block.
- Cover both scoping rules in the existing metadata test suite.

## Impact

The change affects the offline candidate linter and its unit tests. It uses `skip_specs: true` and preserves the candidate CLI interface.
