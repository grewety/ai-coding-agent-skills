## MODIFIED Requirements

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging standalone reviewer and orchestration bundle
- **THEN** apply the common 150-file and 120,000-byte script ceilings and the same skill byte and line checks as for source
- **AND** both keep all public CLI entrypoints and byte-identical shared delivery modules
#### Scenario: Check reviewer source headroom
- **WHEN** the candidate gate measures reviewer `SKILL.md`
- **THEN** warn from 20,400 bytes and at 500 lines, fail above 24,000 bytes or 500 lines and impose no character quota on the entry file or the Herdr section. A missing required Herdr section still fails
