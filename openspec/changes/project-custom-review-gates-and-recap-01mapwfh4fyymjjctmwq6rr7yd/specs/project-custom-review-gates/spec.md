## Purpose

Select domain reviews per brief, verify outcomes on the shipped commit and learn from repeated findings.

## ADDED Requirements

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

### Requirement: Revision-bound evidence

The wiki SHALL validate ordered per-change records including gate, phase, full commit, outcome, reviewer, calendar date, evidence reference, findings and optional timing and rework. Required pre-plan and pre-finish reviews SHALL need a current pass or reasoned operator waiver before shipment. Shipped checks SHALL also cover post-merge reviews.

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

#### Scenario: Clean wave

- **WHEN** every gate passes with no findings
- **THEN** no gate improvement is proposed even with prior failures
