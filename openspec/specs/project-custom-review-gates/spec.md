---
metadata_version: 1
artifact: spec
capability: project-custom-review-gates
---
# project-custom-review-gates Specification

## Purpose

Select domain reviews per brief, verify outcomes on the shipped commit and learn from repeated findings.

## Requirements

### Requirement: Declarative project policy

The wiki SHALL default to no gates and validate unique kebab-case IDs, phases, triggers, modes, boolean required flags, inert descriptors and optional vault-local Markdown rubrics. Commands SHALL require a trust pin and MUST NOT run from Markdown.

#### Scenario: Unsafe policy

- **WHEN** a descriptor lacks its required pin or a rubric crosses a symlink, traverses directories or targets private metadata
- **THEN** validation fails and planning withholds the brief

#### Scenario: Standalone rubric

- **WHEN** only a project gate references a valid rubric
- **THEN** the project provides its incoming link

### Requirement: Review packet selection

Wave planning SHALL include matching definitions and rubric paths for always, scope path glob, tag or label and explicit opt-in triggers. The Supervisor SHALL pass them to the authorized Driver and reviewer for the declared phase.

#### Scenario: Additional review

- **WHEN** a brief selects an opt-in gate
- **THEN** automatically matched required reviews remain in the packet and unknown IDs block admission

#### Scenario: Explicit scope

- **WHEN** path reviews are configured
- **THEN** the wiki SHALL validate every comma-separated relative scope before matching, reject empty entries, traversal and absolute paths, and accept case-insensitive `none` only alone
- **AND** wave planning SHALL block a known directory missing its trailing slash, except for `.`
- **AND** offline matching SHALL protect literal directory prefixes before `**` without treating a file consumed by `**` as a subtree

#### Scenario: Optional selectors

- **WHEN** an opt-in field is null or a tag scalar is blank
- **THEN** it adds no selections and a quoted tag such as `"[wip] note"` remains scalar

### Requirement: Revision-bound evidence

The wiki SHALL validate ordered per-change records including gate, phase, full commit, outcome, reviewer, calendar date, evidence reference, findings and optional timing and rework. The 40-digit `head_sha` and 64-digit command `trusted_sha256` SHALL use lowercase hex. Required pre-plan and pre-finish reviews SHALL need a current pass or reasoned operator waiver before shipment, including local commit.

#### Scenario: Historical shipment

- **WHEN** a brief ships
- **THEN** the wiki SHALL stamp `review_gates_required` with the matched required `gate_id:phase` pairs or `none`
- **AND** checks SHALL validate stamp syntax independently of live policy, preserving retired IDs and leaving unstamped legacy shipments exempt

#### Scenario: Private proof boundary

- **WHEN** a hook or bare wiki check validates the vault
- **THEN** it SHALL check policy and brief structure without accessing private gate records
- **AND** explicit `wiki-check.mjs --records-root <dir>` SHALL audit all stamped requirements including `post_merge` after integration

#### Scenario: Updated revision

- **WHEN** the current commit differs from the reviewed commit or the latest attempt is unsuccessful
- **THEN** shipment is blocked until fresh qualifying evidence is recorded

#### Scenario: Unreadable proof

- **WHEN** a record is malformed, linked or missing for a required review
- **THEN** verification fails closed

### Requirement: Evidence-driven retrospective

The recap SHALL report per-gate runs, status totals, failure reasons, rework and elapsed time in JSON and Markdown. Questions 2, 4 and 7 SHALL consider this evidence.

#### Scenario: Recurrence

- **WHEN** a current failure or finding repeats across attempts or waves
- **THEN** the preview proposes an improvement and only an explicit brief write creates a draft
- **AND** the writer SHALL stamp `review_gate_key` with the gate ID and skip an existing match in Now, Next or Later

#### Scenario: Retained summaries

- **WHEN** an attempt fails or reports findings
- **THEN** it SHALL have a nonblank summary
- **AND** recap SHALL reject sensitive summaries using the drift hygiene checks before writing any output

#### Scenario: Clean wave

- **WHEN** every gate passes with no findings
- **THEN** no gate improvement is proposed even with prior failures
