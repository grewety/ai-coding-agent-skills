---
metadata_version: 1
artifact: spec
capability: path-containment-and-self-improvement
---
# path-containment-and-self-improvement Specification

## Purpose

Define the requirements and acceptance scenarios for the path-containment-and-self-improvement capability.

## Requirements

### Requirement: Contained record paths

Both delivery operations packages SHALL ship the same path containment helper. The helper SHALL reject invalid or escaping paths and SHALL return the resolved target on success. Record reads, writes and staging operations SHALL retain the existing filesystem custody checks.

#### Scenario: Resolve a contained path

- **WHEN** a caller supplies a valid relative or absolute descendant of the root
- **THEN** the helper returns the resolved absolute target
- **AND** resolving to the root itself succeeds only with explicit root allowance

#### Scenario: Reject invalid or escaping paths

- **WHEN** a root or target is invalid, or the target resolves to a parent, sibling, or other volume
- **THEN** containment validation fails before record I/O

#### Scenario: Reject an escaping staging link

- **WHEN** a staged file path leaves the destination directory
- **THEN** publication cleanup fails before removing the stage

### Requirement: Zero-confirmation approach default

The Supervisor SHALL execute the recommended safe and reversible engineering default within the existing grant when the goal, scope, hard invariants and spend caps have zero drift. The Supervisor SHALL record a one-line audit note for that decision and SHALL escalate at governance gates.

#### Scenario: Handle routine authorized work

- **WHEN** the approved boundaries still hold and the recommended action is safe and reversible
- **THEN** the Supervisor executes it directly and records the action, rationale and authority

#### Scenario: Obtain a governance decision

- **WHEN** the work drifts, exceeds the paid external spend cap, requires a destructive or irreversible trade-off, has ambiguous product direction, needs a substantive security or CI false-positive disposition, or reaches protected finish without an applicable Wave-Train mandate
- **THEN** the Supervisor stops and presents a Decision Card

### Requirement: Mandatory end-of-wave retrospective

The Supervisor SHALL perform a seven-question retrospective after every wave and SHALL use its findings to prioritize the next engineering briefs within existing wiki authority.

#### Scenario: Close any wave

- **WHEN** a wave ends
- **THEN** the Supervisor evaluates speed and critical path, preventable roundtrips and rework, token and context efficiency and session rotation, unexpected behavior and footguns, headroom and cap pressure, unnecessary interruptions, and plan reprioritization
- **AND** it prioritizes speed and unblocking work in `briefs/next/` before the next wave
- **AND** it keeps at most 15 active operational pitfall rules and retires rules once verified code fixes handle them
