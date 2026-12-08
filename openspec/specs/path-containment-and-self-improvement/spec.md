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

### Requirement: Ownership-bound Supervisor pane retirement

For qualified Orca and Herdr rotation, the playbook SHALL close verified stale Supervisor panes in the wiki workspace by default after verifying live successor turn startup, exact prompt ingestion and focus. The private prompt SHALL pass `prior_supervisor_handle` for successor-led retirement on boot. Cleanup SHALL verify Supervisor and native agent identity and preserve active Drivers, unrelated shells and panes with uncertain ownership or workspace.

#### Scenario: A focused successor takes custody

- **WHEN** a visible successor pane has started a live turn, ingested the bound prompt and received verified focus
- **THEN** the Supervisor closes only verified stale Supervisor panes in that wiki workspace
- **AND** the successor retires the verified predecessor identified by `prior_supervisor_handle`

#### Scenario: Startup or pane identity is uncertain

- **WHEN** successor startup, prompt ingestion, focus or the candidate pane's identity and wiki workspace cannot be verified
- **THEN** the Supervisor leaves the affected pane open

### Requirement: Sequential publication and targeted Driver checks

For sequential wave publication, the playbook SHALL require the next unpublished sibling candidate to be rebased or fast-forwarded onto the freshly verified `origin/main` after the preceding PR merges and before first push. Drivers SHALL run the phase brief's targeted local checks, including affected Node test suites, candidate verification and the build, leaving the full three-OS parallel shard matrix to CI.

#### Scenario: A preceding sibling PR merges

- **WHEN** an authorized Driver prepares the second or a later sibling candidate for first publication
- **THEN** the Driver updates the unpublished candidate against the verified target and renews the applicable exact-head checks and review before any push

#### Scenario: A Driver verifies a candidate locally

- **WHEN** the Driver reaches the fast-gate boundary
- **THEN** the Driver runs the targeted suites, candidate check, build and any other required phase gates
- **AND** CI runs the full parallel shard matrix
