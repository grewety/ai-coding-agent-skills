---
metadata_version: 1
artifact: spec
capability: project-brief-review-gate
---
# project-brief-review-gate Specification

## Purpose

Let a project require a recorded review of the current brief before scheduling it for work.

## Requirements

### Requirement: Optional project review policy

The wiki SHALL default an omitted `brief_review_gate` to `none`, accept only `none` or `required`, and validate any `brief_review_rubric` as a vault-relative path to an existing regular file without traversal or symbolic links. It SHALL reject backslashes, any `.git` segment and the path `_meta/local.md` regardless of case.

#### Scenario: Standalone checklist

- **WHEN** only the project rubric pointer references a valid checklist
- **THEN** strict validation counts that reference as an incoming link

#### Scenario: Existing project

- **WHEN** a project omits the gate or selects none
- **THEN** briefs need no review fields for promotion or planning

#### Scenario: Invalid policy

- **WHEN** the gate is invalid or the rubric is missing, unsafe or non-regular
- **THEN** wiki-check reports the project policy error and promotion and scheduling fail closed

#### Scenario: Starter upgrade

- **WHEN** an operator upgrades a verified 1.35.0 starter
- **THEN** the runtime includes review validation and preserves project settings and user-owned rubric files

### Requirement: Canonical brief approval

The wiki SHALL require `brief_review_status: approved`, nonblank `brief_review_by`, a real YYYY-MM-DD `brief_review_at` and a matching lowercase 64-hex `brief_review_sha256` for required reviews. It SHALL compute SHA-256 over compact UTF-8 JSON with ordered keys `title`, `scope_paths`, `scope_specs`, `depends_on`, `body`, using null for absent fields and the complete trimmed LF-normalized body. Reviewer names and rubric paths SHALL exclude control and Unicode format characters.

#### Scenario: Scalar metadata

- **WHEN** a brief contains a list in any of the four review fields
- **THEN** wiki-check reports brief-scalar regardless of lane or gate setting

#### Scenario: Compute without approving

- **WHEN** the operator invokes brief-review-hash with a project and change ID
- **THEN** it prints only the digest or structured JSON without editing the vault
- **AND** changing live metadata, review fields, lane or CRLF encoding preserves the digest

#### Scenario: Review becomes stale

- **WHEN** the title, scope paths, scope_specs, dependencies or substantive body changes
- **THEN** the existing digest no longer attests to the current brief

### Requirement: Enforce review at admission

The wiki SHALL enforce required review on Next and Now promotion, exclude ineligible Next briefs from wave plans, check both lanes offline and surface review problems in Later and Next audits.

#### Scenario: Missing or malformed approval

- **WHEN** a required approval is missing or malformed
- **THEN** promotion points to brief-review-hash and any configured rubric, the planner reports brief_review_missing and the audit withholds Later promotion
- **AND** moves to Later or Parked remain possible

#### Scenario: Stale approval

- **WHEN** a well-formed approval has the wrong digest
- **THEN** the planner reports brief_review_stale, the audit flags it and wiki-check reports affected Next and Now briefs

#### Scenario: Current approval

- **WHEN** approval matches the current content
- **THEN** existing eligibility, custody and admission checks still apply

#### Scenario: Revised prerequisites in Next

- **WHEN** a dependency edit would invalidate required approval on a Next brief
- **THEN** reprioritization refuses the edit and directs the operator to edit in Later, review again and record the new digest before returning to Next

#### Scenario: Independent intake admission

- **WHEN** an operator records or refreshes the four brief review fields after intake admission
- **THEN** admission remains valid for the same content and evidence
