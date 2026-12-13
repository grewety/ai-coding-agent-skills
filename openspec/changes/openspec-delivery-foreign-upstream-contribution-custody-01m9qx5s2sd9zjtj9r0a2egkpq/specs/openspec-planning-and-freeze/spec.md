## ADDED Requirements

### Requirement: Explicit foreign integration policy at freeze

Delivery SHALL default to operator and require explicit external-upstream selection with two verified roots. Freeze SHALL bind the original code parent, mode, upstream repository and branch, issue and approved store plan. Only this route MAY carry explicit null github_issue and matching null issue through freeze and evidence validation. Contribution and closeout SHALL require a canonical matching PR.

#### Scenario: Freeze without a documentation issue
- **WHEN** a verified external-upstream proposal declares explicit null and the two roots and store policy pass
- **THEN** freeze binds null and the original code parent without inventing a ticket or requiring a prospective PR

#### Scenario: Reject downgrade or ambiguous selection
- **WHEN** roots overlap, mode conflicts, a foreign selection lacks a store, an issue field is missing or malformed, or a foreign plan is replayed as operator
- **THEN** validation stops before accepting the plan or evidence

#### Scenario: Preserve default custody
- **WHEN** mode is omitted or operator and a required issue is null or an external integration loses submitted ancestry or changes the reviewed tree
- **THEN** existing issue, scope, ancestry and exact-tree safeguards reject the affected operation
