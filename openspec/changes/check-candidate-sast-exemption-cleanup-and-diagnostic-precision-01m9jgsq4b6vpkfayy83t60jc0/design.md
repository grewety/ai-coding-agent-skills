---
metadata_version: 1
artifact: design
change: check-candidate-sast-exemption-cleanup-and-diagnostic-precision-01m9jgsq4b6vpkfayy83t60jc0
---

## Release manifest sink

Exempt the read on the exact approved helper line in the release notes script
when the helper's call sites still use literal JSON path components. The
first matching line identifies the approved read. Other declarations remain
subject to the callback sink check.

## Cleanup diagnostics and retry values

Repository validation errors name the rejected file. Cleanup reads carry an
explicit success or failure tag. Cleanup diagnostics use recognized system
error codes or normalized validation messages and use a generic fallback for
other failures. Retry analysis rejects unary keywords and checks the value of
numeric arithmetic using a small operator parser. The simple-call filter
continues to send ambiguous values through token analysis.

## Source reads and scan timing

Cleanup, package inspection, static scope, sink checks and host-path export
share one promise per repository-relative script path for each candidate run.
Text analysis decodes the bytes and host-path export reuses the raw bytes.
The cleanup headroom timer measures analysis after discovery and reads. An
integration test counts opens and reads for paths shared by these checks.
