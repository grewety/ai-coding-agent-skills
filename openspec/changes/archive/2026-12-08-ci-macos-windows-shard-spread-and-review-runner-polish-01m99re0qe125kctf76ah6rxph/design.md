---
metadata_version: 1
artifact: design
change: ci-macos-windows-shard-spread-and-review-runner-polish-01m99re0qe125kctf76ah6rxph
---

## Decisions

The previous Windows shard 3 combined direct review, delivery operations, and low-touch review. The previous macOS shard 1 combined direct review, PR-fix lineage, protected finish, and incremental review. Use the mean job elapsed time across PRs #300 and #301 to adjust the relative weights of files in those assignments. Normalize to the previous Windows and macOS weight totals as relative load estimates. For macOS, adjust suites with existing estimates of at least four seconds and retain the existing fallback for the remaining files. The Windows job count stays at four, the macOS count at two, and Ubuntu continues to run the full inventory.

The local tests verify separation, exact coverage, and a maximum-to-minimum load ratio of 1.05. The macOS hosted target is at most six minutes per shard and requires comparable hosted measurements. The Wave 17 macOS averages total 813 seconds, so redistributing that elapsed time alone cannot establish the target.

Interpret a single standalone JSON fence at the verdict boundary, including the result string of an accepted envelope. Preserve strict JSON parsing, the exact-head and session checks, and the verdict schema. Check the fallback credential's optional numeric expiry against an injectable clock, after the bounded read and before launch. Preserve precedence for the explicit environment token and keep credential contents out of diagnostics.

Track the lexical context in and around template interpolations, including nested templates, and recognize regular expressions after logical operators and case labels. Keep template text and regular expression bodies opaque to filesystem sink matching while scanning executable template expressions. Keep the existing guarded read and report the changed script's path and byte limit if oversized. Use the existing canonical skill version lookup and manifest reader for wiki CLI version parity.
