---
metadata_version: 1
artifact: design
change: pr-watch-http-stderr-precision-and-eof-coverage-01m9jsy2qppp6hqgpks2h4e8t6
---

## Poll error classification

Match HTTP statuses against stderr alone. Continue using the command error
message as the reported detail. Keep EOF in the transport error-code allowlist
and preserve detection of EOF diagnostics on stderr.

## Verification

Drive the watcher with a fake clock and synthetic command errors. Verify that
each allowlisted HTTP status and the EOF error code lead to a retry. Verify
that HTTP tokens in command messages fail immediately when stderr is absent,
empty, or reports a permanent error. Run the required local gates before committing.
