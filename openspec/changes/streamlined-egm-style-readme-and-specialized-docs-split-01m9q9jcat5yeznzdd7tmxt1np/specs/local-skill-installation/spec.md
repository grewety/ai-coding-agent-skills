## ADDED Requirements

### Requirement: Concise installation entry point
The distribution SHALL provide a root README of at most 300 lines and 16,000 UTF-8 bytes with host installation, a first change, external store guidance and all nine skills in four bundles. It SHALL preserve the Claude Desktop installation anchor and link to specialized guides for version pins, executable recipes and role boundaries.

#### Scenario: Check installation guidance offline
- **WHEN** a candidate exceeds either README limit or omits a required companion pin or worker handoff reference in environment preparation
- **THEN** local verification fails and identifies the affected document
