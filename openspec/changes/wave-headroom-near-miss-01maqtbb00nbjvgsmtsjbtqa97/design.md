---
metadata_version: 1
artifact: design
change: wave-headroom-near-miss-01maqtbb00nbjvgsmtsjbtqa97
---

# Design

## Context

At 503f376267ea58bb38a3c183a53619c38375162e both delivery specs approach the 45,000-byte cap. The wiki playbook mixes setup with custody and scheduling. Its 47 files already exceed the package advisory of 46. Keep the limits in scripts/limits.json unchanged.

## Goals / Non-Goals

Restore space for routine edits while keeping all behavior and evidence requirements. Leave installation methods, CLI options, default authority, generated runtime logic and unrelated packages unchanged.

## Decisions

### Split by operator responsibility

Move setup through upgrade and private host onboarding together. Leave daily work and shipment in delivery-wiki. Group the native Windows Herdr lifecycle and interactive Core succession together. Leave cross-adapter controls, Orca and governance in release-train-supervision. This keeps whole scenarios with their rules and avoids splitting by document length.

| Capability | Requirements | Scenarios | Projected UTF-8 bytes |
| --- | ---: | ---: | ---: |
| delivery-wiki | 41 | 123 | 32,866 |
| delivery-wiki-onboarding | 16 | 46 | 12,378 |
| release-train-supervision | 51 | 110 | 33,579 |
| herdr-supervision | 11 | 28 | 11,628 |

For each source, match every REMOVED heading to one identical ADDED heading and copy the complete original block in source order. Use scripts/project-openspec-spec.mjs in memory with the source or undefined for new specs. Include the current-spec identity header in new file estimates. Compare sorted lists of complete blocks across each projected pair against the original, excluding only separating newlines. Reject duplicate, missing or altered text even when counts match. Recheck size and metadata after separately authorized archive. Direct main spec edits alongside deltas would fail main_spec_edits.

The Supervisor suite extracts `Operator wave decision` up to the following heading from release-train-supervision. Both headings remain. Other name hits in the reviewed tests, guides and root policy refer to example scope, CLI usage or guide names. Metadata validation and archive use capability paths dynamically. No capability list update or new edit scope is needed.

### Keep the entry point actionable

Move the detailed backlog review, roster, lease, reconciliation and lane publication procedures from section 1 into a focused brief custody reference. Put the portfolio ranking, dependency checks, pair selection and handover procedure under wave planning in references/wave-friction.md. These adjacent sections contain about 9 KB together. One new file yields 48 package files. Keep short linked directions at each decision point, including authority, lease checks, readiness lint, advisory wave-plan invocation and strict verification. Retain the private pointer guard and minting example in place for executable workflow tests.

Inventory every command, rule and link before moving text. Rebase relative paths, preserve anchors or leave linked entry headings, then check every destination in source and packaged copies. Verify original commands, flags, ordering, opt-ins and stop conditions remain discoverable. Keep entry-point assertions and extend tests to follow the referenced procedures. Measure final bytes including frontmatter and count published files. Prefer existing references when they match the topic.

### Synchronize distribution

Bump skill, scaffold and CLI from 1.39.3 to 1.39.4 and the marketplace bundle from 1.49.2 to 1.49.3. Check current release notes, README, environment, installation, operations and workflow guides, owning indexes, package assertions and installer examples against built contents. Preserve historical entries. Limit CLI manifest changes to the version value.

## Risks / Trade-offs

- Parallel work on #1061 shares the manifest, release notes, installer tests and other companions. Compare against the integrated base and preserve sibling changes. Recheck pins and gates after reconciliation. Exclude .gitignore, CLI bin and pack.mjs, scripts/build-distribution.mjs, tests/delivery-operations-fixture.mjs and tests/delivery-operations-briefs.test.mjs from edits. Stop on competing ownership or a required scope expansion.
- A moved instruction can become invisible to a reader or test. Verify packaged navigation and synthetic workflows before acceptance. Keep the package advisory visible even below 50 files.
- If upstream requirements change, repeat the block comparison and return substantive conflicts for review. Before archive, withdraw paired deltas together. After promotion, use a separately authorized inverse change.

## Authority and verification

Phase 1 runs strict change validation and issue-required metadata validation only. Leave the local outcome unchecked. After charter review, approval and grant, run all contract gates and inspect projected sizes and headroomAlerts. Respect 120 minutes, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds including corrections. Stop on uncertain spend or custody. No external runs or protected finish are included.
