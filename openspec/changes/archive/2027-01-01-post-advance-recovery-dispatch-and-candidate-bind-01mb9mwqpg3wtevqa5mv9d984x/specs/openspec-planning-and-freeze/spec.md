## ADDED Requirements

### Requirement: Preserve ordinary source capacity after planning recovery

Delivery and independent review SHALL recognize remaining source corrections without an additional `cycles` grant only for a planning hold with a verified signed advance into implementation or its subsequent review. Both the phase limit and any cumulative limit MUST have room for the next correction. Live authority, custody, history, spend and blocker checks SHALL still apply.

#### Scenario: Dispatch before the first implementation commit
- **WHEN** planning recovery advances to implementation at the approved plan with zero of three source corrections used, sufficient cumulative capacity and all ordinary dispatch checks satisfied
- **AND** initial dispatch omits the candidate in a lifecycle worktree with a linked dependency directory
- **THEN** delivery uses the plan for the allowance check and dispatches without charging a correction
- **AND** an explicit mismatched head fails verification

#### Scenario: Charge each ordinary correction
- **WHEN** three valid source successors are recorded against a limit of three with sufficient cumulative capacity
- **THEN** each successor advances the exact history and charges one phase correction and one cumulative correction when tracked
- **AND** another correction requires valid active funding for every exhausted counter

#### Scenario: Earlier stops prevail
- **WHEN** cumulative capacity runs out first, a live blocker intervenes, required authority expires or is revoked, or a hold began outside planning without applicable cycles authority
- **THEN** remaining phase capacity alone permits neither new correction work nor a source charge
- **AND** verification of completed results cannot reopen capacity

### Requirement: Bind the first implementation candidate under recovery

A signed implementation advance to review or finish MAY bind a different candidate only after a verified planning-to-implementation advance, with no recorded source edges and correction usage equal to the handoff count. Custody SHALL verify descent from the recorded candidate and equality of all committed planning inputs before accepting the change. The ledger SHALL retain all supplied implementer families and sessions and exclude them from assessment and closure.

#### Scenario: Review and close the first descendant
- **WHEN** implementation advances to review with descendant C1 of the plan, unchanged planning inputs and zero corrections since handoff
- **THEN** live and replayed recovery identify C1 without consuming a correction
- **AND** exact independent review and result for C1 allow advance to finish, verified integration and archive once all existing closure checks pass

#### Scenario: Advance directly to finish
- **WHEN** the same initial binding conditions hold on an implementation advance directly to finish
- **THEN** recovery binds C1 without waiving any required proof or publication hold

#### Scenario: Reject invalid replacements
- **WHEN** the proposed replacement is unrelated, changes planning inputs, follows a source correction, has a divergent correction count, originates outside planning recovery or advances from review
- **THEN** recovery refuses the replacement and preserves the recorded candidate and charges

#### Scenario: Exclude every author
- **WHEN** a proposed assessor or closer shares a family or session with any writer bound on the initial advance
- **THEN** recovery rejects that route even if another writer supplied the primary identity
