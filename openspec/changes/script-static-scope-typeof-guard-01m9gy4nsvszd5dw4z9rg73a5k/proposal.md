---
metadata_version: 1
artifact: proposal
change: script-static-scope-typeof-guard-01m9gy4nsvszd5dw4z9rg73a5k
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/532
---

## Why

The candidate gate reports undeclared identifiers in valid runtime availability
checks such as `typeof SomeRuntimeGlobal === "undefined"`.

## What Changes

- Allow unary `typeof` to probe a bare identifier, including a parenthesized
  identifier.
- Keep resolving references inside compound operands and at other use sites.
- Cover safe guards and exact diagnostic locations in the existing candidate
  test suite.

## Capabilities

`scope_specs: none`. The change corrects the local static scope check.

## Impact

The change affects the scope analyzer and its tests. The analyzer continues
to operate on source text without filesystem access or dependencies.
