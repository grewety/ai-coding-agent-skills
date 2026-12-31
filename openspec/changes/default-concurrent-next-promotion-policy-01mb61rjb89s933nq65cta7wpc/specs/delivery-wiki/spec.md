## ADDED Requirements

### Requirement: Resolve project promotion policy

The wiki SHALL resolve an omitted `next_promotion_policy` in a readable project profile to `concurrent` with source `default`. Explicit `concurrent` and `after-wave` SHALL have source `PROJECT.md`. JSON results for brief-audit, wave-plan, brief-ship, env-probe and wiki-check SHALL report `nextPromotionPolicy` and `source` per selected project.

#### Scenario: Mixed vault

- **WHEN** env-probe or wiki-check inspects projects including wiki, an explicit override and an invalid profile
- **THEN** JSON retains each valid resolution and identifies the failing project without following unsafe paths or defaulting the invalid value
- **AND** wiki-check reports invalid policy under `project-schema` and preserves the same exit decision in JSON and default text modes, including strict warnings

#### Scenario: Reject invalid configuration

- **WHEN** a selected profile declares a blank or unsupported policy
- **THEN** brief-audit, wave-plan, brief-move and brief-ship fail before recommendation or mutation, including previews

### Requirement: Admit reviewed work to Next by project policy

The wiki SHALL apply promotion timing independently of review, intake eligibility, contribution rules, identity, revision and custody checks. Every move SHALL retain applicable checks even on retries.

#### Scenario: Work remains in Now

- **WHEN** an otherwise admissible Later or Parked brief moves to Next while another brief remains in Now
- **THEN** concurrent permits the move and after-wave refuses without mutation with a structured error citing `next_promotion_policy: after-wave`

#### Scenario: Prove an empty lane

- **WHEN** after-wave checks new admission with an unreadable or malformed Now entry
- **THEN** it refuses admission until Now is verifiably empty
- **AND** once empty it permits an otherwise valid promotion

#### Scenario: Recover or repeat

- **WHEN** a validated Now brief rolls back to Next or a valid Next move repeats under after-wave
- **THEN** occupied Now does not prevent rollback or the same-lane no-op

### Requirement: Report a live shipment revisit

A successful live brief-ship SHALL identify the completed transition as the revisit trigger in JSON. It SHALL preserve shipment identity, success and hint independently of subsequent advisory reads.

#### Scenario: Ship the first of two siblings

- **WHEN** one Now brief ships and another remains
- **THEN** concurrent returns the refreshed `nextPromotionCandidates` and `nextPromotionReviewQueue` for that project
- **AND** after-wave defers both lists until a shipment leaves a verified empty Now

#### Scenario: Audit unavailable

- **WHEN** post-shipment inspection fails or cannot verify the remaining lane
- **THEN** the result reports unavailable advice alongside successful shipment without rollback, retry or a false empty recommendation

#### Scenario: Preview only

- **WHEN** brief-ship runs with --dry-run --json
- **THEN** it returns policy and preview with null hint, writes nothing and emits no completed trigger or post-shipment advice
