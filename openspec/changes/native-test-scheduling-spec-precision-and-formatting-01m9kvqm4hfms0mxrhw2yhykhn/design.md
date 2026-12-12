---
metadata_version: 1
artifact: design
change: native-test-scheduling-spec-precision-and-formatting-01m9kvqm4hfms0mxrhw2yhykhn
---

## Context

The current native test scheduling spec is close to its 32,000-byte limit. The review corrections and scenario spacing require room within that limit.

## Goals / Non-Goals

- Restore the reviewed qualifiers, explicit subjects, and canonical Markdown spacing and apostrophes.
- Preserve requirement and scenario headings, scenario bullets, identifiers, thresholds, and normative polarity.
- Keep the scheduling implementation and CI configuration outside the change scope.

## Decisions

- Use complete requirement replacements in a single `MODIFIED Requirements` delta. This preserves current spec custody until archival.
- Shorten repeated subjects and wordy clauses while retaining each obligation.
- Project the delta against the current spec and check byte size, spacing, punctuation, and semantic lint before the local commit.

## Risks / Trade-offs

- Full requirement replacements produce a large delta because formatting affects many scenarios. Compare the projected structure with the current spec to catch omissions.
