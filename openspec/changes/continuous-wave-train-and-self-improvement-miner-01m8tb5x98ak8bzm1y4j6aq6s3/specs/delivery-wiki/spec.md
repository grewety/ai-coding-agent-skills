## ADDED Requirements

### Requirement: Priority-aware safe wave planning
The planner SHALL prioritize eligible loop-improvement briefs while retaining maximal disjoint wave selection, dependency and overlap safety, and SHALL report actionable decoupling hints for coarse-path collisions without granting authority.

#### Scenario: Improvement competes with feature
- **WHEN** an eligible loop-improvement brief conflicts with a regular feature brief
- **THEN** the recommendation favors the improvement subject to safe disjoint selection and reports the collision and any decoupling hint

### Requirement: Structured wave handover
The planner SHALL support a compact machine-readable handover containing selected identities, evidence and non-authoritative provisional operational hints without making dispatch decisions or mutating Git state.

#### Scenario: Handover requested
- **WHEN** a caller requests handover emission
- **THEN** the output contains the recommendation and provisional hints and does not grant authority or weaken gates

### Requirement: Evidence-based wave recap
The wiki runtime SHALL audit retained completed-wave verification records and friction events into a structured recap and scoped loop-improvement candidates, read-only by default; durable recap or brief writes require explicit write flags.

#### Scenario: Friction audit without write flags
- **WHEN** retained evidence includes receipt retries, CLI or schema errors, shell startup races, headroom near-misses or overlap collisions
- **THEN** the recap reports evidence-linked metrics and candidates without modifying Git or wiki state

#### Scenario: Governance and operational observations
- **WHEN** the audit classifies governance concerns and operational friction
- **THEN** governance candidates are observations with human-required gates in later briefs and operational hints are non-authoritative and accompanied by later brief candidates

#### Scenario: Missing friction log distinguishes unavailable from zero
- **WHEN** a completed wave has a retained verification record whose friction log source is missing or unreadable
- **THEN** the recap identifies the missing source and marks its retry count unavailable rather than reporting zero

#### Scenario: Complete friction log with zero retries
- **WHEN** a completed wave has a complete, readable friction log recording zero retries
- **THEN** the recap reports a measured count of zero retries with its evidence source

### Requirement: Explicit scope and path hygiene
Explicit valid scope_paths SHALL determine path scope without treating conceptual backticked prose tokens as unresolved paths. Hygiene checks SHALL distinguish generic Windows environment-variable examples from concrete user-specific AppData paths.

#### Scenario: Explicit scope and generic example
- **WHEN** a brief has valid explicit scope_paths and conceptual backticked tokens, or documentation contains a generic Windows environment variable example
- **THEN** those tokens do not cause unresolved-scope or appdata-path false positives, while unsafe explicit paths and concrete private paths remain blocked
