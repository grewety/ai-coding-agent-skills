---
metadata_version: 1
artifact: tasks
change: recursive-cleanup-cold-scan-speed-and-sast-guard-hardening-01m9jchj2qgrq5rpnavjbqrdzz
---

## 1. Candidate gate

- [x] Reduce cold cleanup scan time and preserve safe source reads.
- [x] Detect raw filesystem callback reads and cover accepted and rejected cases.
- [x] Reject invalid retry expressions, scrub diagnostics, and inject the scan clock.

## 2. Verification

- [x] Run the focused test inventory, strict OpenSpec and metadata validation, distribution build, and candidate gate.
