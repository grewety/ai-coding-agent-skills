---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-sinks-precision-and-hints-01m9kneqsstnhrjye1vc1p66et
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/736
---

## Why

The local candidate gate misses dynamic-path wrappers written as object or
class methods. Its packaged-script guidance assumes helpers that a skill may
not ship, and its inspection guards can turn a packaged-script warning into
a failure under the sink check.

## What Changes

- Detect method shorthand, including async methods, static methods, and
  accessors, in the added-line scan for packaged scripts.
- Use warning severity for packaged-script inspection diagnostics and give
  remediation that works inside a skill package.
- Verify method detection, control-flow exclusions, warning text, and
  root-script failure severity with synthetic Git fixtures.
