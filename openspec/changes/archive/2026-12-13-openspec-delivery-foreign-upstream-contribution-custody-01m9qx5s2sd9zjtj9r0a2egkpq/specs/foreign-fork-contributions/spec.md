## ADDED Requirements

### Requirement: Seal and renew contributed custody

OpenSpec Delivery SHALL seal a portable contributed checkpoint only after verifying the approved two-root foreign plan, fresh open review-ready upstream PR observation, exact candidate scope, passing contributor gates and independent read-only worktree acceptance. It SHALL check every submitted commit for forbidden delivery paths at every depth and stop without merging, archiving, closing issues or marking release or shipment.

#### Scenario: Hand off with existing upstream governance
- **WHEN** a scoped candidate leaves inherited AGENTS.md untouched and the observed PR base, head, checks and review meet handoff policy
- **THEN** the checkpoint records contributed and permits no dependency release or automatic wiki write

#### Scenario: Reject concealed edits
- **WHEN** any submitted commit changes openspec, .openspec.yaml, AGENTS.md or _meta as a path component at any depth, even transiently or by rename
- **THEN** submission fails even if the ultimate diff is in scope

#### Scenario: Renew after feedback or base advancement
- **WHEN** the prior chain verifies, the same PR has a newly reviewed head based on the refreshed upstream tip and the frozen contract is unchanged
- **THEN** renewal appends a digest-linked checkpoint with the refreshed pair, new exact gates and review and the original plan digest

#### Scenario: Preserve the previous submission on failure
- **WHEN** the previous seal is invalid, PR identity changes, gates or review are stale, or approved planning content drifts
- **THEN** no successor is admitted and plan drift requires refreeze and fresh approval
