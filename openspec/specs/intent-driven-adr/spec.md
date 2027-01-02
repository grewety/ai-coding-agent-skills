---
metadata_version: 1
artifact: spec
capability: intent-driven-adr
---
# intent-driven-adr Specification

## Purpose

Define portable downstream intent-driven planning and architecture decision custody without changing this repository's selected schema.

## Requirements

### Requirement: Intent-driven planning identity
Delivery SHALL support downstream intent-driven plans through freeze, review, execution and finish while preserving existing pinned schema behavior.

#### Scenario: ADR participates in review identity
- WHEN an intent-driven change stages its required `adr.md` alongside proposal, specs, design and tasks
- THEN complete planning inventory, digest and approach review packet include its exact bytes
- AND a changed or missing required ADR invalidates the corresponding evidence

#### Scenario: Confined draft
- WHEN unattended planning precedes freeze
- THEN writes remain inside the change directory and proposed ADR content is staged there
- AND accepted numbered repository ADRs are materialized only after freeze and approval with execution authority

### Requirement: Accepted ADR custody
Delivery SHALL protect accepted numbered ADRs and validate their supersession graph in downstream repositories.

#### Scenario: Materialization preserves approved decision
- WHEN an approved frozen `adr.md` is materialized as a new `adr/NNNN-<slug>.md`
- THEN each numbered ADR matches its corresponding source decision in the frozen approved draft
- AND only assigning the sequential number and filename slug and setting the acceptance status and date are permitted transformations; all decision content and supersession references remain unchanged
- AND ambiguous correspondence or any other content change blocks admission

#### Scenario: Unapproved decision substitution
- WHEN the frozen draft approves option A but the numbered ADR selects option B
- THEN admission fails even if the draft and previously accepted ADRs are unchanged

#### Scenario: Complete materialization at finish
- WHEN finish reconciles the decisions approved for materialization in the frozen `adr.md` with the numbered ADRs produced for that change
- THEN each approved decision has exactly one matching numbered ADR and each such ADR matches exactly one approved decision
- AND missing, duplicate, extra or ambiguous matches block finish

#### Scenario: One of two approved decisions is omitted
- WHEN the frozen draft approves two independent decisions for materialization but only the first has a numbered ADR
- THEN finish is blocked until the second decision has its matching numbered ADR

#### Scenario: Supersession
- WHEN a decision changes
- THEN a new ADR references its predecessor using `Supersedes:` and accepted ADR bytes remain unchanged
- AND invalid or missing references, cycles, unsafe paths and edits to accepted ADRs block admission

#### Scenario: Unattended interactive rule
- WHEN proposal rules require an interactive-only skill and unattended propose-to-freeze is selected
- THEN delivery stops with an actionable diagnostic instead of silently bypassing the rule

### Requirement: Portable architecture guidance
The delivery package SHALL provide attributed ADR and design guidance without mutable installed skill state or external runtime dependencies.

#### Scenario: Reader uses design references
- WHEN an adopter authors architecture and behavior evidence
- THEN guidance covers MADR-minimal, Nygard and Y-statement forms, immutable supersession, a three-part ADR gate, plain Mermaid C4, reader-centered state projection and counterexample replay
- AND it does not write preferences into the installed package or require Java, TLC or network-downloading mise

### Requirement: Compatibility and distribution limits
The change SHALL preserve existing workflows and fit established distribution constraints.

#### Scenario: Package and schema remain compatible
- WHEN packages and tests are built
- THEN this repository remains `spec-driven`, existing frozen plans retain their policy, and shared inventory copies remain synchronized
- AND delivery contains at most 150 files, `change-guard.mjs` at most 120,000 bytes, and `openspec-integration/spec.md` at most 100,000 bytes under the shared policy
- AND packaging and current installation and workflow documentation reflect the resulting package
