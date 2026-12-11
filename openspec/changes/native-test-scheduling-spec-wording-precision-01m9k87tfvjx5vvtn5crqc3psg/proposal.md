---
metadata_version: 1
artifact: proposal
change: native-test-scheduling-spec-wording-precision-01m9k87tfvjx5vvtn5crqc3psg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/716
---
# Proposal

## Why

Four wording advisories from the Wave 92-C review identify ambiguities in the native test scheduling contract.

## What Changes

- Describe hosted and Blacksmith weights as separate records that can hold equal values.
- Specify individual test assignment across three workers.
- Identify the heaviest and lightest workers in both `1.05` comparisons.
- State the effective per-file shard bound as an explicit exception to the override rule.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling` clarifies existing scheduling requirements.

## Impact

The delta preserves compatibility with the current runner, fixture inventory, and CI configuration. The phase brief authorizes local authoring, verification, and a commit.
