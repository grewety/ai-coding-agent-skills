---
metadata_version: 1
artifact: design
change: project-custom-review-gates-and-recap-01mapwfh4fyymjjctmwq6rr7yd
---

## Context

The portable wiki has a dependency-free YAML subset and a fixed runtime ownership manifest. Wave planning already reads a verified scope snapshot. Closed wave records identify shipped changes and drive the drift audit.

## Goals / Non-Goals

Select reviews deterministically without granting execution or publication authority. Preserve the independent brief approval and drift checks. Do not install tools, execute Markdown or authenticate reviewers from note contents.

## Decisions

- Extract frontmatter parsing from CLI help. Decode flat block mappings only for the gate list and reuse scalar decoding. Register verified Markdown rubrics as project links. Resolve triggers against the selected brief and union them with explicit requests.
- Read ordered JSON arrays in per-change records. Require a pinned command descriptor. The authorized host verifies pins and operator waiver provenance. Use the latest attempt for each gate and phase, preserving failed and stale attempts for learning. Require current pre-plan and pre-finish results before shipment and audit post-merge results in shipped checks.
- Count actionable records per gate, including retained earlier waves for recurrence. Require a current defect before drafting a Later brief. Use stable identities and evidence hashes, and keep private reviewer details out of generated notes.

## Risks / Trade-offs

A changed head requires another review. Records are trusted only within operator-controlled custody. Summaries intended for retention must be sanitized by the reviewer.

## Migration Plan

Recognize the prior starter during preview and require normal confirmation before installing the updated runtime. Omit the project list to keep existing behavior.
