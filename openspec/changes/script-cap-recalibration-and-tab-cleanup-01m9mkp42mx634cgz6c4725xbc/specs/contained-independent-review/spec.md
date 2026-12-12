## MODIFIED Requirements

### Requirement: Reviewer package headroom

Reviewer packages SHALL retain distribution headroom.
#### Scenario: Package inventory
- **WHEN** packaging the standalone reviewer and its orchestration bundle
- **THEN** reviewer inventory has at most 45 files (50-file distribution cap)
- **AND** every script is at most 50,000 bytes with a headroom warning at 46,000 bytes
- **AND** `SKILL.md` is at most 5,800 characters
- **AND** both packages retain all public CLI entrypoints and byte-identical shared delivery modules
