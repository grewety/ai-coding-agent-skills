---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-sink-keyword-and-computed-methods-01m9krhv7pqy67dfhdkyesx17w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/742
---

## Why

The candidate gate misses added packaged-script filesystem wrappers when an
object or class method uses a control keyword, computed expression, or quoted
string as its key.

## What Changes

- Recognize those method heads in object and class bodies while keeping
  statement blocks quiet.
- Extend the packaged-script fixture to cover keyword, computed, quoted,
  private, and generator methods and the corresponding control-flow exclusions.

## Impact

The existing packaged-script warning applies to more method forms. Root-script
checks, check names, exit codes, and the JSON schema retain their current
behavior. This advisory correction uses the existing capability contract.
