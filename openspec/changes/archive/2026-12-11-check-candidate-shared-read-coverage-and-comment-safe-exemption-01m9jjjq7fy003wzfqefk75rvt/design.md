---
metadata_version: 1
artifact: design
change: check-candidate-shared-read-coverage-and-comment-safe-exemption-01m9jjjq7fy003wzfqefk75rvt
---

## Release manifest read

Match the approved declaration in the shared script tokenizer and bind the
exemption to its read token. Keep the existing literal manifest path requirement
for callers. Exercise comments, template literal text, and additional raw reads.

## Retry arithmetic

Keep the bounded numeric parser and reject unary signs on the unparenthesized
left operand of exponentiation. Retry counts require positive integer Numbers,
so reject BigInt operands in constant arithmetic.

## Shared reads and verification

Track asynchronous opens and reads, plus synchronous reads, for the fixture
scripts used by the cleanup, static scope, sink, and export path checks. Run the
scoped suites, strict OpenSpec and metadata validation, the distribution build,
and the local candidate gate before committing.
