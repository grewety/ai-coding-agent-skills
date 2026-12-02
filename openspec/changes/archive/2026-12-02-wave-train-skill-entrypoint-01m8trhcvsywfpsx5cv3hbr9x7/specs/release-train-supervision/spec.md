# Spec Delta

## ADDED Requirements

### Requirement: Explicit short Wave-Train invocation
The Supervisor SHALL recognize an explicit `wave-train` subcommand with an optional project and bounded overrides. Plain Supervisor invocation SHALL retain manual single-decision behavior and SHALL NOT grant a Wave-Train.

#### Scenario: Explicit request with defaults
- **WHEN** an operator invokes `/release-train-supervisor wave-train [<project>]` or `$release-train-supervisor wave-train [<project>]` under an adopting project policy
- **THEN** the Supervisor uses at most three waves, six wall hours, operational auto-promotion enabled, and `wave-train.pause` under the verified private records root unless valid overrides are supplied
- **AND** it verifies a bounded revocable grant and all separate phase authority before dispatch

#### Scenario: Plain resume
- **WHEN** the operator invokes the Supervisor without `wave-train`
- **THEN** it resumes manual supervision or presents a manual Decision Card without inferring a train grant

#### Scenario: Explicit overrides
- **WHEN** the operator supplies valid `max-waves=<n>`, `max-wall-hours=<h>` or `auto-promote=true|false`
- **THEN** the Supervisor applies those bounds within applicable project policy and retains explicit long-form overrides

#### Scenario: Rejected overrides
- **WHEN** an invocation supplies an invalid value such as `auto-promote=flase`, conflicting flags, duplicate flags or an unknown override key
- **THEN** the Supervisor rejects each such invocation and stops before dispatch

### Requirement: Resolve train context before authority
The Supervisor SHALL resolve the project, vault and private records root unambiguously from verified context and verify the selected project's reciprocal repository association, whether selected explicitly or automatically, before constructing the grant or pause-file path. Ambiguity SHALL produce a manual Decision Card without launch or promotion.

#### Scenario: One eligible project
- **WHEN** a verified vault has exactly one non-wiki project and no explicit project was supplied
- **THEN** the Supervisor may select that project after verifying its reciprocal repository association

#### Scenario: Explicit project among multiple projects
- **WHEN** an operator names an eligible project in a verified vault containing multiple non-wiki projects
- **THEN** the Supervisor selects the named project only after verifying its reciprocal repository association

#### Scenario: Stale reciprocal association
- **WHEN** the selected project's vault entry points to a repository that does not confirm the reciprocal association
- **THEN** the Supervisor presents a manual Decision Card before constructing a grant or pause-file path and does not launch or promote

#### Scenario: Missing or ambiguous context
- **WHEN** the project, vault or pause-file root is missing, conflicting or ambiguous, including multiple eligible projects without a selection
- **THEN** the Supervisor stops at a manual Decision Card and does not infer a train or dispatch

### Requirement: Preserve bounded train safety at short entry
The short entrypoint SHALL use the existing bounded train lifecycle, structured startup handover, live safety checks, end-of-wave recap and qualified fresh-session rotation. It SHALL preserve compatibility with existing valid grants and pause-file conventions.

#### Scenario: Train startup and continuation
- **WHEN** the context and authority are verified
- **THEN** the Supervisor obtains `wave-plan --emit-handover`, checks the pause file and live evidence, and follows exclusive claim and separate phase-grant checks before dispatch
- **AND** at wave exit it runs `wave-recap` and rotates to a qualified fresh Supervisor session before a successor

#### Scenario: Stop or governance observation
- **WHEN** the pause file exists, limits expire or exhaust, goal/scope/invariant drift occurs, CI or security fails, or required evidence is unresolved
- **THEN** the train halts before further dispatch
- **AND** governance observations remain human-required while only eligible operational improvements can be promoted under the flag and all delivery gates

#### Scenario: Existing explicit grant
- **WHEN** a previously valid long-form grant uses its existing `pause-<id>` convention
- **THEN** it remains valid and is checked under its original bounds without silently changing its pause path
