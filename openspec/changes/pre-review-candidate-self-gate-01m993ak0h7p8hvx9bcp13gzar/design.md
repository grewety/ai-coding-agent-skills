---
metadata_version: 1
artifact: design
change: pre-review-candidate-self-gate-01m993ak0h7p8hvx9bcp13gzar
---

## Context

Packaging tests, review export preflight, OpenSpec validation, and Hermes parity already have separate entry points. Mechanical errors found after review admission consume time and may require another candidate review.

## Goals / Non-Goals

- Report actionable failures and approaching size limits in one local run, with a default runtime target under 15 seconds.
- Keep the working tree and index read-only. Reuse existing build, scanner, and export policies.
- Keep review admission, publication, and hosted checks under their existing authority.

## Decisions

- Discover package files from canonical sources and compare the shared script copies by raw bytes. Check packaged Markdown references and literal relative module loads without importing skill entry points.
- Resolve `--base` locally and check candidate postimages and tracked tests with native operator roots and a generic Linux temp root.
- Use an isolated output directory for the distribution build and build the Hermes baseline from the resolved Git commit when a trusted scanner is configured.
- Emit stable check names and separate warnings and failures. Missing optional prerequisites and explicit skip flags have visible skipped statuses.

## Risks / Trade-offs

- Companion plugins and skills have independent versions, so check both pins where the documentation identifies them separately.
- Export smoke checking complements sealed review export and does not create review evidence.
