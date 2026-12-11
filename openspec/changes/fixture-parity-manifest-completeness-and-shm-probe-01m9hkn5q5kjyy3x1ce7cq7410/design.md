---
metadata_version: 1
artifact: design
change: fixture-parity-manifest-completeness-and-shm-probe-01m9hkn5q5kjyy3x1ce7cq7410
---

## Fixture manifest parity

Check for an own manifest entry for each suite with an enforced worker count
before importing test registrations. Use the same rule for the synthetic
calibration fixture and the distribution manifest. Verify the diagnostic for a
deleted entry, rejection of an incorrect count with the correct total, and
acceptance of the exact count. The temporary repository owns fixture cleanup.

## Matrix and Linux fixture checks

Check the Ubuntu job count directly and use the shard-count table for macOS
and Windows. Keep the candidate script below 45,500 bytes. Before the
shared-memory test creates scratch space, check that the Linux process can
write to and traverse `/dev/shm`. Report a skip when that check fails.

Run the four scoped Node suites, strict OpenSpec validation, issue metadata
validation, the build, and the candidate gate against `origin/main`. The
fixture parity check must run in under two seconds on Windows.
