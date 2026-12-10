---
metadata_version: 1
artifact: design
change: script-static-scope-typeof-guard-01m9gy4nsvszd5dw4z9rg73a5k
---

## Operand boundaries

After unary `typeof`, look ahead for an identifier surrounded by zero or more
balanced pairs of parentheses. Parse the operand normally and exempt that
identifier token only if parsing ends at the detected boundary. Member access,
calls, and other postfix operations consume additional tokens. Compound
expressions inside parentheses have additional tokens before the closing pairs.

Record exemptions by token identity so later references to the same name still
undergo scope resolution. Nested unary operators each parse their own operand.
Direct analyzer tests check the exact name and line, and candidate fixtures
check the repository-relative diagnostic. Verify the packaged script scan
against the existing inventory and the 500 ms limit.
