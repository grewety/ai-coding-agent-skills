## ADDED Requirements

### Requirement: Trusted public GitHub issue intake

The wiki SHALL offer read-only offline replay and opt-in live public GitHub
intake. It SHALL validate the project's approver account pins and require a
trusted current label event or unedited approval comment at or after the
latest issue edit. A supplied hash prefix SHALL match the canonical title
and body SHA-256. Issue text SHALL appear only as sanitized display data.

#### Scenario: Approve an actionable issue

- **WHEN** a pinned maintainer approves an open actionable issue and the live revision matches the evidence
- **THEN** a write MAY create a Ready brief in Next with the issue URL and exact source hash

#### Scenario: Quarantine unverified or sparse intake

- **WHEN** approval is unverified, the intake uses replay, a trusted hold is active or concrete details and approved scope are absent
- **THEN** a write SHALL keep new briefs in Later and distinguish missing details from triage

#### Scenario: Preserve bindings and reject stale promotion

- **WHEN** a bound issue closes, is held or its live hash differs from the brief pin
- **THEN** intake SHALL report the condition and leave the brief intact
- **AND** promotion and wave selection SHALL require current live eligibility

#### Scenario: Bound intake writes

- **WHEN** more eligible issues exist than the requested write cap
- **THEN** intake SHALL create at most the cap of new brief files with invariant names and SHALL preserve existing issue bindings
