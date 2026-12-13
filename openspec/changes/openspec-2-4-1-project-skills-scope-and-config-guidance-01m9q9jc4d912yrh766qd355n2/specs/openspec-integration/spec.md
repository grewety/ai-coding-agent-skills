## ADDED Requirements

### Requirement: OpenSpec 2.4.1 project configuration
The repository SHALL validate project skill placement, operation guidance and Copilot settings separately from change metadata and document safe setup on Node 22.20.0+ with a 2.4.0 CLI floor.

#### Scenario: Project settings
- **WHEN** a project declares skillsScope, operations or githubCopilot
- **THEN** validation accepts project or global placement, optional string lists for apply and archive guidance and optional boolean cloudAgent, rejecting invalid values

#### Scenario: Freshness inspection
- **WHEN** a Driver checks skill freshness
- **THEN** the Driver inspects update dry-run output and stops on prompts, failures, unverifiable files or global edits without automatically forcing init or update
