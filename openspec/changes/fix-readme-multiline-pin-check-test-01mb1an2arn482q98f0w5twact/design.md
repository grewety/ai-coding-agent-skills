---
metadata_version: 1
artifact: design
change: fix-readme-multiline-pin-check-test-01mb1an2arn482q98f0w5twact
---

# Design

## Context

The checked-out README currently puts all four pins on one line. The headroom test selects that line before padding it. In contrast, `checkVersions` removes backticks and searches the whole file for each pin independently. The reported wrap needs no parser change.

## Goals / Non-Goals

**Goals**

Make the failure reproducible even when the real README fits on one line. Preserve exact UTF-8 byte counts and diagnostics.

**Non-Goals**

Keep production version matching, README prose, line limits and shard inventories unchanged.

## Decisions

1. In the existing isolated candidate copy, read the delivery-operations and intent-driven-testing plugin versions from the marketplace and the wiki-delivery-sync and release-train-supervisor versions from their canonical skill frontmatter once. Hardcoded versions would drift on release. Extracting a paragraph would retain a dependency on editorial layout.
2. Construct a compact README with the bundle, wiki sync and Supervisor labels on the first line and the backticked intent-driven-testing pin on the next. End with a newline before padding. Calculate padding with `Buffer.byteLength` and retain the multibyte and odd-byte fill.
3. Give the existing 15,199-byte case a named multiline subtest. Assert the later pin survives in the padded input and the candidate's `versions` check passes with no failures or README warning. Reuse that invocation and the existing Git setup. Keep the remaining loop cases and missing-file and directory checks.

## Risks / Trade-offs

Synthetic pins could conceal stale documentation. Preserve the independent version checks against the real README and their negative controls. Confirm the regression by reducing the synthetic input to the bundle line during local verification and observing the missing pin, then restore the complete input. Keep this diagnostic out of the committed run count. Compare equivalent Windows timings before claiming parity.
