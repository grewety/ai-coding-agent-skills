---
metadata_version: 1
artifact: design
change: executable-specs-and-tdd-skills-01m8k0ta87hctr8bk7ehxv6byg
---

# Design

## Context

The catalog currently discovers seven packages and assigns each to one of three explicit marketplace bundles. Its builder rejects hidden package paths. The downstream upstream inspiration at `intent-driven-dev/intent-driven-template` revision `1d57f2c292459767df95516733700b0c29f94c2b` defines line-preserving extraction and delta-aware composition; it uses an MIT license credited to Intent-Driven Template Contributors. This project has a separate freeze and Git ownership boundary.

## Goals / Non-Goals

Make both opt-in methods portable and independently testable across JavaScript and Python, with complete attribution and no runtime installation dependency. Do not select either method for this repository or import upstream Git-zone rules.

## Decisions

- Use separate packages at `skills/software-development/openspec-spec-as-source` and `skills/software-development/test-driven-development`. Include each adapted package's complete MIT copyright and permission notice in a supported distributable reference file, alongside source/revision attribution. Root-only license files would be omitted by current package discovery.
- Place extraction and composition contracts and Gherkin authoring guidance in references; ship equivalent Node ESM and Python standard-library helpers and the requested lint configuration. A narrowly defined allowed `assets/.gherkin-lintrc` must preserve the rejection of other hidden and unsafe paths, with negative tests. Copying an unsupported hidden file silently is not acceptable.
- Synthesize a feature with one output line for every Markdown line. Map headings to structure, copy Gherkin steps verbatim and use comment lines for non-Gherkin input; track all fence types and fail for malformed executable structure. Delta composition masks MODIFIED/REMOVED current rules by capability and requirement heading, detects conflicting active supersession, reports exclusions, and excludes archive paths independently at discovery and composition. Runner guidance must account for cucumber-js line targeting and behave's skip semantics. Synthetic trees test both stacks against identical expected behaviors and source lines.
- Retain observable assertions, vertical red-green-refactor, boundary-only mocking and deterministic replay of model counterexamples in focused TDD references. Delivery continues to own approval, orchestrator-only Git and task progress; the skills never add a competing Git zone.
- Add `intent-driven-testing` version 1.0.0 with exactly the two new skills. Preserve existing bundle members and versions. Update actual catalog counts and native-copy inventories to nine while preserving seven where it refers to the distinct existing required workflow skills or historical artifacts. In `docs/delivery-operations.md`, change only the authorized bulk-count phrase, preserving sibling Orca edits on eventual rebase.
- Capture baseline and candidate using the same trusted unmodified Hermes scanner. Require three passing negative controls, safe verdicts with zero findings and zero community refusals for each new package, and no added findings, severity or occurrences for existing packages against the exact base. Preserve the existing `autonomous-implementation-review` and `openspec-delivery` community refusals as baseline facts, not approvals. The unchanged release scan may exit nonzero for those cautions; retain that raw result and use the adopted evidence guard's independently verified baseline disposition for local gate acceptance. Publication still requires safe community verdicts. Tests exercise parity, unsafe paths and the full distribution; exact candidate and checkbox child each receive all six gates and independently retained evidence.

## Risks / Trade-offs

- [Dual implementations drift] → Shared synthetic input/output and failure cases enforce parity, including fence edge cases and archive filtering.
- [Silent loss of runnable scenarios] → Reject malformed input and conflicting deltas; retain exclusion reports with source locations.
- [Concurrent documentation and bundle edits] → Respect the named exclusive paths and only the authorized companion count phrase; reconcile sibling edits during separately authorized integration.
- [Generated artifacts or scanner failures] → Build in isolated scratch space, preserve scan evidence and stop on missing prerequisites, new findings, or a non-safe new package. Preserve unchanged baseline refusals and apply only the verified local baseline disposition. No scanner bypass or profile install.

## Migration Plan

Local delivery ends at reviewed finish readiness; publication and installed-profile updates require separate authority. Existing clients can continue using current packages. Reverting an unintegrated candidate removes the new catalog entries without modifying installed profiles.
