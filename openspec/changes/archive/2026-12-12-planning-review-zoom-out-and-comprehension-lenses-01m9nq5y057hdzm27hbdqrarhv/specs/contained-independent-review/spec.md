## ADDED Requirements

### Requirement: Include both lenses in the existing planning packet

The reviewer SHALL receive Zoom-Out and Comprehension instructions together in each new approach packet. The system SHALL preserve the original prompt bytes when replaying earlier launches.

#### Scenario: New approach review

- **WHEN** the reviewer receives a planning packet
- **THEN** both lenses use the same files, session, receipt and review budget

#### Scenario: Replay an earlier launch

- **WHEN** a retained launch predates the rubric
- **THEN** the verifier checks its original invocation digest without adding either lens

#### Scenario: Candidate review

- **WHEN** the reviewer receives a code candidate
- **THEN** the prompt and receipt contract remain unchanged
