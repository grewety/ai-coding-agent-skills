---
metadata_version: 1
artifact: design
change: pr-watch-remove-dead-eof-code-and-transport-precedence-test-01m9jywjcbq1kck2vkwzkjpsa7
---

## Poll error classification

Match EOF in GitHub CLI stderr. GitHub CLI exits carry numeric exit codes,
so remove EOF from the allowlist for named process errors. Continue reading
HTTP status tokens from stderr and reporting the original command error message.

## Verification

Use synthetic command errors to cover EOF on stderr, a synthetic EOF code
with a permanent diagnostic, and a transport diagnostic on stderr paired with
an echoed HTTP status in the command error message. Run the required local gates
for the candidate and synchronized 1.24.14 release companions.
