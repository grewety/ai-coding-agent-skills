---
metadata_version: 1
artifact: design
change: pr-watch-transient-http-retry-resilience-01m9jmppce774hf9xzk730r43j
---

## Poll retries

Classify GitHub HTTP 499, 502, 503 and 504 responses and the known timeout,
connection reset, DNS, TLS handshake and EOF transport diagnostics as transient.
Authentication and other permanent HTTP responses, invalid JSON and missing
executables fail immediately.

Count every attempted observation. A successful poll clears the consecutive
failure count. Each retry waits at most one polling interval and uses only the
remaining watch deadline. Exhaustion returns `unverified` with the last poll
error. Successful pending polls retain the existing deadline behavior.

## Evidence

Verify the expected PR head before reading checks or threads. Preserve existing
settlement and exact-head evidence requirements. Use a fake clock and synthetic
GitHub diagnostics to verify retry limits, recovery, deadlines and permanent
failures.
