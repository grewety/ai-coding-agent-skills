---
metadata_version: 1
artifact: design
change: readonly-review-env-containment-quoted-path-and-base-ancestor-diagnostics-01m9j727dmnz2s51gw5fc93jks
---

## Design

Apply the existing lexical and canonical exclusion checks to the home, application data and system root variables. On Windows, remove matched double quotes around a search path entry before checking it and omit entries with leftover quotes.

Validate the refresh injection before credential handling. Preserve the default refresh for `undefined`, the disabled mode for `null` and `false`, and the timeout for injected functions. Keep the error text fixed so it cannot disclose the supplied value.

Check ancestry using resolved commit IDs before reading credentials or preparing the review. An empty Git ancestry path identifies a divergent range, while failed Git reads retain the bounded Git error. Recheck the pinned base after review using the existing integrity check.
