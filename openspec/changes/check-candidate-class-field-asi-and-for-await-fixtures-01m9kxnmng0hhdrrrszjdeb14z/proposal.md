---
metadata_version: 1
artifact: proposal
change: check-candidate-class-field-asi-and-for-await-fixtures-01m9kxnmng0hhdrrrszjdeb14z
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/756
---

## Why

A line break after an expression keyword can make the candidate gate treat
part of a class-field initializer as a new method. The packaged-script
fixtures also need to pin the loop and operator contexts used by the same
callback scanner.

## What Changes

Narrow the class-field ASI heuristic and verify the function expression's
range and sink location. Cover object methods after `for await ... of` and
relational operators, and quiet statement blocks after `.of` and `?.of`.

## Capabilities

This correction to the candidate gate's callback analysis uses
`skip_specs: true`.

## Impact

The change affects the recursive cleanup analyzer, the packaged-script
sink fixtures, and this local OpenSpec record. It preserves the candidate
CLI contract and uses the existing test inventory and dependencies.
