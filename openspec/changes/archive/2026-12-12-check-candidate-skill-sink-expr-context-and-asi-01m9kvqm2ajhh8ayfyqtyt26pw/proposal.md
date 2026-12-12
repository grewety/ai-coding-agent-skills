---
metadata_version: 1
artifact: proposal
change: check-candidate-skill-sink-expr-context-and-asi-01m9kvqm2ajhh8ayfyqtyt26pw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/749
---

## Why

The candidate gate misses packaged-script filesystem wrappers in some object
literal expressions and after class fields that use automatic semicolon
insertion. Its regression fixture also needs to cover control flow inside a
method with no path parameter.

## What Changes

- Recognize object method heads after spread, `for…of`, and relational operators.
- Recognize class method heads after fields terminated by automatic semicolon
  insertion.
- Assert exact warning locations for the added cases and quiet results for
  nested control flow that reads a variable from the enclosing scope.

## Impact

The existing packaged-script warning covers more methods. The check names,
exit codes, and JSON report format retain their current contract.
