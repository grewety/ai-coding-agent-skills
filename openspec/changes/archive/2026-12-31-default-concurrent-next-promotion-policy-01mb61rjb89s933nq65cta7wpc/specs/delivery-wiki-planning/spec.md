## ADDED Requirements

### Requirement: Separate actionable Later briefs from pending reviews

The existing audit SHALL partition otherwise eligible Later IDs in stable rank order into disjoint `nextPromotionCandidates` and `nextPromotionReviewQueue` when promotion timing allows. It SHALL preserve the dependency-bearing `promotionCandidates` filter and dual-only `reviewSignals` independently.

#### Scenario: Review is the only blocker

- **WHEN** valid Later briefs declare `depends_on: none` or all prerequisites have verified shipment evidence
- **THEN** gate none or satisfied required or dual review places each ID in the candidate list
- **AND** a missing, stale or incomplete required approval places the ID only in the review queue until the existing review workflow satisfies the gate

#### Scenario: Another blocker remains

- **WHEN** an identity is ambiguous, scope or dependencies are malformed, or a prerequisite lacks verified shipment
- **THEN** neither list includes that brief even if review is also pending
- **AND** Parked and existing Next work stay outside both Later lists

### Requirement: Repeatable project promotion advice

Read-only brief-audit and wave-plan JSON SHALL report the same project-specific policy, provenance and revisit classification for equivalent inputs. Multi-project results SHALL keep policies and IDs associated with their projects. Wave selection SHALL keep advisory Later work separate from executable targets.

#### Scenario: Repeat planning against historical shipments

- **WHEN** wave-plan runs twice against unchanged live lanes, profiles and supplied evidence with only historical Shipped entries
- **THEN** both runs return identical promotion advice without inventing a current-wave shipment, consuming a trigger or changing the vault
- **AND** verified archived prerequisites may still release dependencies

#### Scenario: Portfolio with different timing

- **WHEN** concurrent and after-wave projects each have active Now siblings
- **THEN** only the concurrent project surfaces the two lists and the other reports deferral
- **AND** the deferred project exposes both lists once Now is verifiably empty

#### Scenario: Admission does not authorize dispatch

- **WHEN** a Next brief has an unresolved prerequisite, conflicts with active Now scope or lacks valid required readiness or overlap evidence
- **THEN** readiness lint and overlap checks prevent executable dispatch under either policy and identify blockers
- **AND** advice alone never records review, moves a brief or grants execution
