## MODIFIED Requirements

### Requirement: Trusted public GitHub issue intake
Intake SHALL offer offline read-only replay/opt-in live; check project approver account pins; need trusted current label event or unedited approval comment at/after last edit; match hash prefix to canonical title+body SHA-256; issue text: sanitized display data only.

#### Scenario: Approve an actionable issue

- WHEN pinned maintainer approves open actionable issue; live rev matches proof
- THEN write MAY create a Ready brief only in Later with issue URL/exact hash

#### Scenario: Quarantine unverified or sparse intake

- WHEN approval unproved, replay, active trusted hold or missing details and approved scope
- THEN writes SHALL keep new briefs in Later; separate detail gaps from triage

#### Scenario: Preserve bindings and reject stale promotion

- WHEN bound issue closed/held or live hash off pin
- THEN intake SHALL report cause, keep brief
- AND promotion/wave selection SHALL require live eligibility

#### Scenario: Bound intake writes

- WHEN eligible issues exceed cap
- THEN intake SHALL create <= cap new invariant-named brief files, keep existing issue bindings

## ADDED Requirements

### Requirement: Shadow-store drift snapshots
Wiki SHALL audit a verified shadow store from clean vault Git HEAD, projecting project OpenSpec paths as canonical paths and retaining product code evidence. Dirty or unverifiable vaults SHALL fail closed.

#### Scenario: Audit shadow capabilities

- WHEN a shadow project requests shipped capabilities or all specs
- THEN requests SHALL use vault HEAD as store_head and validate spec and product code citations
- AND archived retirement evidence SHALL be resolved from the same vault HEAD

### Requirement: Shadow-store orphan exemption
Wiki SHALL limit the shadow-store orphan-page exemption to Markdown under `projects/<project>/openspec/specs/` and `projects/<project>/openspec/changes/` while retaining hygiene and broken-link checks.

#### Scenario: Check shadow planning artifacts

- WHEN strict wiki checking scans Markdown in canonical specs or active or archived changes
- THEN those artifacts SHALL not produce orphan-page warnings
- AND broken links or hygiene violations SHALL still fail the check
