---
metadata_version: 1
artifact: design
change: pr-watch-transient-classifier-precision-and-evidence-cli-headroom-01m9jpt7456dnhqnejb3fxc5ap
---

## Polling and retry classification

Move the bounded polling loop and its validation to external verification.
Keep the evidence CLI's watcher export and default GitHub observer. Preserve
the allowlisted HTTP statuses and use the process error code and standard error
for transport diagnostics. Test command failures that echo a transport token
in the repository argument and provide no diagnostic output.

Count observe attempts, including failed attempts. Preserve deadlines,
exact-head verification, check settlement and review-thread reporting.

## Package limits

Keep the evidence CLI below 39,000 bytes and external verification below
39,500 bytes. Update the skill, bundle and companion release pins to 1.24.12.
