---
metadata_version: 1
artifact: design
change: wave-drift-a2a3c1cb42d68dfac9c8-01maqtbb00x0tkmx42vwa5ptss
---

# Design

## Context

The Recap inputs requirement already covers new briefs. The gap arises at creation, before shipped-scope validation. In wiki-transition.mjs, briefTemplate already emits the sentinel for brief-new. The external-manual assertion in delivery-operations-briefs.test.mjs checks a second brief created with brief-new, so it cannot detect missing scope on the original intake file.

## Goals / Non-Goals

Make every fresh brief explicit about spec scope. Keep existing vault files, review digests, permissions and shipped validation intact. Operators still replace none with the affected capability keys when scope changes.

## Decisions

| Writer | Output and regression evidence |
| --- | --- |
| wiki-wave-recap.mjs laterBrief | Select item.capability for drift and the string none otherwise. Preserve drift_key only on drift and review_gate_key on gate candidates. Read back drift, friction and review-gate files in the Supervisor suite. |
| wiki-heartbeat.mjs laterText | Set the string none in the existing fields object. Check a written signal brief and repeat detection without duplicate writes. |
| wiki-issue-intake.mjs createBrief | Set the string none independently of status and scope_paths. Inspect the first written issue, PR and manual files, including ready path hints and triage. Preserve source and evidence bindings. |
| templates/change-brief.md | Add the plain scalar in frontmatter. Check the parsed starter and its scaffolded copy alongside the existing briefTemplate control. |

Use the writers' existing serialization. Assert a single field and its parsed value so quoted YAML remains valid. A shared formatter would couple otherwise independent formats for a single constant.

wiki-check.mjs admits the field and validSpecKey accepts none. wiki-overlap.mjs discards the sentinel while retaining real keys. Keep the existing overlap controls and Supervisor missing and malformed shipped-scope fixtures. Exercise a generated no-spec brief through shipped recap without injecting the field.

## Risks / Trade-offs

- tests/delivery-operations-workflows.mjs lines 172–173 compare the starter's complete sorted key set. Insert scope_specs between prs and slug while preserving strict equality. The second starter consumer round-trips the note. Run both via tests/delivery-operations.test.mjs. Its scalar validation fixtures remain independent.
- tests/delivery-operations-briefs.test.mjs imports wiki-issue-intake.mjs. The Supervisor and operations suites exercise delivery-operations-wave-train.mjs, including scaffold version evidence. Keep version assertions exact and verify packaging with synthetic vaults.
- Review hashes include scope_specs. Leave prior approvals and evidence untouched. Do not silently normalize old files or relax diagnostics.
- The recap and intake scripts start at 42,234 and 43,195 bytes. Keep field additions small and below the 46,000-byte warning. The contributor chain starts at 24,568 bytes against a 24,576-byte warning. Avoid expanding it for unchanged responsibilities.
