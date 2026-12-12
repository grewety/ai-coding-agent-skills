## MODIFIED Requirements

### Requirement: Include both lenses in the existing planning packet

The reviewer SHALL receive Zoom-Out and Comprehension instructions together in each new approach packet. Each new approach launch SHALL record `planningRubric` as `lenses-v1`. The system SHALL preserve the original prompt bytes when replaying earlier launches.

#### Scenario: New approach review

- **WHEN** the reviewer receives a planning packet
- **THEN** both lenses use the same files, session, receipt and review budget

#### Scenario: Hermes or Pi planning review

- **WHEN** Hermes or Pi reviews a new approach packet
- **THEN** launch evidence identifies the rubric and older attempts replay with their original file inventory

#### Scenario: Replay an earlier launch

- **WHEN** a retained launch predates the rubric
- **THEN** Direct-CLI checks the original invocation digest without adding either lens

#### Scenario: Candidate review

- **WHEN** the reviewer receives a code candidate
- **THEN** the prompt and receipt contract remain unchanged
