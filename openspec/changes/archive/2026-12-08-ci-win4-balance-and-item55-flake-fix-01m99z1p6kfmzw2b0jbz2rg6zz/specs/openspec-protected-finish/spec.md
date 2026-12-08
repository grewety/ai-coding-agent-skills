## MODIFIED Requirements

### Requirement: Bundled finish trigger reservations
A separate named finish grant SHALL support finite selected credit reservations for verified paid triggers across both protected PR chapters and at most one authorized zero-cost CI retry for the same SHA under the verified transient-failure predicate.
#### Scenario: Reserve paid PR trigger credits
- WHEN a finish grant specifies a positive finite credit cap for an identified paid trigger and current complete inventory confirms identity, configuration, exposure, repository, chapter, event, target, exact SHA and cost
- **THEN** durably reserve the matching credits before activation and account for both implementation and closure PRs against the same cap, including across resume and uncertain outcomes.
- AND a grant can cover two Aikido Deep Review credits across the two PRs if the observed inventory matches. Membership in the cap supplies no authority for unrelated triggers or other product operations.
#### Scenario: Retry a proved transient CI failure
- WHEN the grant includes `maxZeroCostCiRetries: 1`, a known zero-cost check has a verified transient failure, and a verified equivalent push run for the identical expected SHA has passed
- **THEN** reserve and perform one specifically scoped retry of that check and verify exact-head results before progress. A changed SHA, unknown cost, exceeded balance, repeated retry, missing evidence or deterministic test failure blocks the bundled action.

#### Scenario: Competing writers attempt the same sequence slot

- **WHEN** two contenders attempt to reserve the same slot from empty journal snapshots
- **THEN** one contender publishes a valid reservation, the other reports a conflict, and the reopened journal contains exactly one reservation
