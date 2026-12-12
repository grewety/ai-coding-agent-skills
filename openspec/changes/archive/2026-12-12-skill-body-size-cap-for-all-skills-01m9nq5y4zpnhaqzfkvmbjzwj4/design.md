---
metadata_version: 1
artifact: design
change: skill-body-size-cap-for-all-skills-01m9nq5y4zpnhaqzfkvmbjzwj4
---

## Context

Eight of nine entry files fit the 24,000-byte budget. OpenSpec Delivery already uses 30,154 bytes. Splitting its instructions is outside this change.

## Decisions

Measure the entire UTF-8 file including frontmatter and line endings during package inspection. Reuse its contents for character checks and reference scanning. Report warnings through the existing packages check so JSON headroomAlerts includes them.

Warn from 20,400 through 24,000 bytes inclusive. Give openspec-delivery a fixed, fail-only ratchet of 30,154 bytes. A percentage warning would fire on every unchanged checkout and obscure new alerts. Never derive the ceiling from the candidate itself.

## Risks

The exception prevents growth but leaves the file above EGM's limit. Remove the exception when a separate reduction brings it within the default budget.
