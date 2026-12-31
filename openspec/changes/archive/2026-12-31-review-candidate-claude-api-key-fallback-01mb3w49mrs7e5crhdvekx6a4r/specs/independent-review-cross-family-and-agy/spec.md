# Spec Delta

## Purpose

Define which reviewer may run next and what evidence can justify a charge.

## ADDED Requirements

### Requirement: Ordered Direct-CLI failover admission

Review and delivery SHALL validate the same schemaVersion 4 host. A Claude host-OAuth primary MAY select a $0 AgY fallbackReviewer, a terminal Claude apiKeyFailover, or both in that order. Either option SHALL require policy.fallbackAllowed === true before admission, reservation, credential access or launch.

#### Scenario: Independent stage qualification

- **WHEN** a host selects both stages
- **THEN** require receipt-only proof, a separately pinned absolute AgY native-home, nativeQualification, verified command denial and fresh isolated sessions
- **AND** bind each stage independently in expect.json, including the paid client, model, effort, api-key auth mode, proof level, maxBudgetUsd and observed runtime version, executable and --max-budget-usd capability
- **AND** reject missing or mismatched bindings and reused sessions at admission or replay as applicable

#### Scenario: Invalid host

- **WHEN** either fallback lacks integrated adoption, a paid stage has a non-Claude client, non-OAuth primary, invalid authentication or mixed primary accounting, or either option accompanies secondOpinionReviewer
- **THEN** refuse the host before any reservation or credential access, including during delivery estimates and harness validation
- **AND** reject paid hosts in cross-critique, --probe-check and --probe without credential access or paid execution

#### Scenario: Bounded estimate

- **WHEN** N packets use a paid host with optional free fallback
- **THEN** reserve tokens for N free invocations or 2N with AgY, report total maximum invocations of 2N or 3N respectively and show estimatedFailoverUsd as the minimum of N times maxBudgetUsd, maxRunUsd and maxChangeUsd

### Requirement: Evidence for each transition

Direct-CLI SHALL evaluate only settled, quiescent, unsuccessful attempts. Paid escalation SHALL require a verified terminal quota or rate-limit failure from every preceding free attempt, bound in order to the packet and runtime. A positive exit alone SHALL NOT establish quota.

#### Scenario: Free transition

- **WHEN** Claude proves 429, 529 or verified quota exhaustion
- **THEN** allow the configured free AgY stage first
- **AND** reject model-unavailable on this edge while retaining 429, 529 and model-unavailable for the existing AgY-to-AgY pair

#### Scenario: Direct paid transition

- **WHEN** no free fallback is configured and the Claude claude-read stream matches caller session, model and normalized workspace with a rejected rate_limit_event followed by a terminal error result with is_error true
- **THEN** require no success subtype, auth failure or allowed overage and seal Claude stream-json rate_limit_result evidence with reason quota_exhausted before considering one paid attempt

#### Scenario: Paid transition after AgY

- **WHEN** Claude qualifies and the AgY agy-json init has a fresh top-level conversation_id UUID matching the terminal frame, with expected init.model and normalized init.cwd
- **THEN** require a terminal error with code 429 or RESOURCE_EXHAUSTED status, or a non-SUCCESS result with structured quota metadata, and no success anywhere
- **AND** seal AgY agy-json error_frame or result_error evidence with reason rate_limited before considering one paid attempt

#### Scenario: Disqualifying history

- **WHEN** any free stage shows 529 even before an AgY 429, model unavailability, 401 or 403, allowed overage, success, cancellation, malformed or conflicting frames, missing proof or only diagnostic text
- **THEN** never inspect the key file or launch paid review
- **AND** reject replay of fabricated, swapped or reordered evidence, nested-only or reused conversation IDs, caller IDs substituted for server IDs and mismatched model, session or workspace
