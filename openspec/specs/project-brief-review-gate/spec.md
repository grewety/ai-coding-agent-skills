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

The wiki SHALL default an omitted `brief_review_gate` to `none`, accept only `none`, `required` or `dual`, and validate any `brief_review_rubric` as a vault-relative path to an existing regular file without traversal or symbolic links. It SHALL reject backslashes, any `.git` segment and the path `_meta/local.md` regardless of case.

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

#### Scenario: Optional legacy family

- **WHEN** a project uses none or required
- **THEN** brief_review_family remains optional and no second record is required

#### Scenario: Scalar metadata

- **WHEN** a brief contains a list in any of the ten review fields
- **THEN** wiki-check reports brief-scalar regardless of lane or gate setting

#### Scenario: Compute without approving

- **WHEN** the operator invokes brief-review-hash with a project and change ID
- **THEN** it prints only the digest or structured JSON without editing the vault
- **AND** changing live metadata, review fields, lane or CRLF encoding preserves the digest

#### Scenario: Review becomes stale

- **WHEN** the title, scope paths, scope_specs, dependencies or substantive body changes
- **THEN** the existing digest no longer attests to the current brief

### Requirement: Enforce review at admission

The wiki SHALL enforce the selected required or dual review policy on Next and Now promotion, exclude ineligible Next briefs from wave plans, check both lanes offline and surface review problems in Later and Next audits.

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

- **WHEN** an operator records or refreshes either slot's review fields after intake admission
- **THEN** admission remains valid for the same content and evidence

#### Scenario: Consistent dual admission

- **WHEN** a dual brief has one valid approval and the other slot is missing, invalid, non-affirmative or stale
- **THEN** brief-move refuses Next and Now, wave-plan excludes the Next candidate, brief-audit reports the problem in Later and Next and withholds promotion, and wiki-check fails for Next and Now
- **AND** a valid pair clears only the review condition

### Requirement: Independent dual attestations

Under dual the wiki SHALL require exactly two scalar slots with prefixes `brief_review_` and `brief_review_2_`, each with `status`, `by`, `at`, `family` and `sha256`. Both SHALL independently satisfy the canonical approval rules for the same current digest. Each family SHALL be a nonblank single-line identifier. Reviewer identities and families SHALL each differ after Unicode NFKC normalization, trimming, whitespace folding and lowercasing. Invalid or conflicting records SHALL fail closed.

#### Scenario: Family provenance

- **WHEN** the CLI explains dual review
- **THEN** it describes family labels as self-reported and requires distinct values

#### Scenario: Independent approvals

- **WHEN** two distinct reviewers record approved outcomes with different valid families, real dates and the current digest
- **THEN** dual review passes without changing the five-field hash

#### Scenario: Invalid family

- **WHEN** either family is missing, blank, a collection or contains a control or format character
- **THEN** review fails with a reason identifying the invalid family field

#### Scenario: Equivalent labels

- **WHEN** either the reviewers or the families match after normalization
- **THEN** the pair fails even if the other labels differ

#### Scenario: Contradictory outcomes

- **WHEN** either slot has changes_requested, rejected, revoked, an unknown status, a repeated key or an invalid date
- **THEN** no approval in the other slot overrides the failure

#### Scenario: Partial refresh

- **WHEN** both records are otherwise valid but only one digest was refreshed after a scope edit
- **THEN** review reports brief_review_stale until both attest to current content

### Requirement: Operator review recording

The wiki SHALL expose `brief-review-record` through CLI discovery and help. It SHALL validate a unique safe brief identity, the selected slot and outcome, the reviewed content digest and a mandatory full-file `--expected-sha` before replacing one slot atomically. It SHALL preserve the other slot and unrelated bytes. Preview and rejected requests SHALL leave the vault unchanged.

#### Scenario: Preview then record

- **WHEN** the operator supplies valid evidence and both matching hashes with --dry-run
- **THEN** the command shows the proposed slot and remaining eligibility problems without writing
- **AND** applying the same request to unchanged bytes updates only that slot and returns the new file hash

#### Scenario: Racing attestations

- **WHEN** two writers start with the same file hash and one records a review
- **THEN** the second fails compare-and-swap even though the content digest is unchanged

#### Scenario: Unsafe or stale request

- **WHEN** the file hash is absent or malformed, the reviewed digest differs, the path traverses a symlink, or the project, lane, filename or change identity disagrees
- **THEN** the command refuses the operation before modifying the brief

#### Scenario: Negative review

- **WHEN** an operator records revoked, rejected or changes_requested over a prior approval
- **THEN** the new decision is visible and dual admission fails

### Requirement: Intake isolation

Intake and offline validation SHALL reject contributor-supplied review fields in either slot and preserve the independent admission binding across subsequent operator reviews.

#### Scenario: Forged review

- **WHEN** contributor input supplies even one reserved field such as brief_review_2_family
- **THEN** intake rejects it and wiki-check flags the offending contribution even under none

### Requirement: Advisory Later review signals

Dual brief-audit SHALL expose deterministic offline warnings for broad directory scopes, annotations for declared shared companions and possible semantic duplicates between Later briefs in text and JSON. These signals SHALL preserve path and spec conflicts, ordering, eligibility and vault contents.

#### Scenario: Mixed overlap

- **WHEN** Later briefs share a declared companion, a directory and descendant file, and a capability
- **THEN** reviewers see the broad scope warning and companion annotation alongside the real path and capability conflicts

#### Scenario: Similar intent

- **WHEN** two Later briefs have substantially similar goals despite distinct paths
- **THEN** the audit identifies the pair and matching terms for human review without changing promotion or scheduling
- **AND** a similar Next or Parked brief does not enter the Later duplicate pairs
