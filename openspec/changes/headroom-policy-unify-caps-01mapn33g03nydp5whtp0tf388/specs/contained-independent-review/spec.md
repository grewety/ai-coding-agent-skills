## MODIFIED Requirements

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging standalone reviewer and orchestration bundle
- **THEN** cap reviewer at 60 files, each script at 50,000 bytes (warn at 46,000) and `SKILL.md` at 5,800 characters
- **AND** both keep all public CLI entrypoints and byte-identical shared delivery modules
