---
metadata_version: 1
artifact: design
change: fixture-manifest-plain-object-guard-and-subtest-cleanup-01m9hnzfm1r645bpb1f2a65q1v
---

## Manifest validation

Parse and validate both manifests before checking suite completeness or
launching fixture registration. Reject null, arrays, and primitive JSON
values with the manifest path and the message `expected a JSON object`.
The parity check keeps its existing read-only, dependency-free execution path
and its Windows runtime target of under two seconds.

## Fixture isolation

Register each restore hook before writing a malformed manifest. Exercise
null and an empty array in each manifest through the candidate gate, asserting
the exact diagnostic. Use the same teardown pattern for both worker-count
cases that register three fixtures.
