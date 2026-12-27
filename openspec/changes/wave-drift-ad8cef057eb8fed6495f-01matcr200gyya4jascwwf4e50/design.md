---
metadata_version: 1
artifact: design
change: wave-drift-ad8cef057eb8fed6495f-01matcr200gyya4jascwwf4e50
---

## Context

`wiki-briefs.mjs` rejects Now and Next before minting an ID. The shared roster check in `wiki-claims.mjs` enforces the same three creation lanes. The closeout reference documents direct Contributed intake for a reviewed submission without an allocated identity. Widening creation would bypass promotion checks.

## Goals / Non-Goals

Make the same lane choices visible in the capability, operator guide and packaged skill. Keep the existing brief format, trusted namer, custody checks and runtime behavior. Leave current specs, historical records, `skills/delivery-operations/AGENTS.md` and both fixture manifests untouched.

## Decisions

### Separate intake from promotion

Replace only the creation and movement scenario in the full modified requirement. Preserve the requirement text and both sibling scenarios verbatim. Promotion to Now or Next enforces configured project review gates and intake admission checks. A move into Contributed starts in Now, and a move out returns to Now or Parked. A new Contributed brief needs external authority, a matching upstream PR, a valid date and a full commit SHA.

In `docs/delivery-operations.md`, reconcile the shared roster instructions with the initial actions and distinguish finding an existing brief in any lane from creating one. Keep the owner requirement specific to shared projects. Clarify manual intake guidance near line 1067. On `brief-new`, the writer accepts manual origin, reference and snapshot evidence only for Later or Parked. These options are mutually exclusive with Contributed and with any outbound submission field. Preserve Later routing for `issue-intake` PRs and manual transfers. Inbound evidence alone cannot authorize Contributed. Align step 4 of `wiki-delivery-sync/SKILL.md` with these rules.

### Test the command and its instructions together

In the existing `tests/delivery-operations.test.mjs` fixture, assert that both now and next fail with `/Later or Parked or Contributed/` and leave no brief. Check that contributed reaches submission validation, rejects missing or invalid evidence and accepts a valid submission with matching lane and status. Reuse the evidence patterns in `tests/delivery-operations-briefs.test.mjs`. In an existing `tests/documentation.test.mjs` block, require “Later, Parked or Contributed” in each creation instruction. A match elsewhere could mask stale advice. Add no test blocks.

### Keep the distribution consistent

Bump wiki-delivery-sync and @grewety/delivery-wiki to 1.39.10 and delivery-operations to 1.49.10. Limit companion edits to applicable pins and release notes in the skill scaffold, CLI package manifest, marketplace, CHANGELOG, README, environment preparation, Claude installation, OpenSpec workflow and the brief’s listed packaging, installer, delivery and release tests. Preserve unrelated and historical pins.

## Risks / Trade-offs

A partial requirement replacement could lose history rules. Compare the projected spec with the original outside the scenario and check the 38,250-byte warning and 45,000-byte limit. Run affected suites, build, strict all-spec validation, issue-required metadata validation and the candidate check against origin/main. Stop for scope drift, missing authority, failed gates or exhausted budgets. The ceilings are 120 minutes, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, four rounds and twenty packets.
