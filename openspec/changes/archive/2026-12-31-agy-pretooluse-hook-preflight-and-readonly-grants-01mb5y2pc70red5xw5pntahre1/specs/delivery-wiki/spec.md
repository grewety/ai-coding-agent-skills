## ADDED Requirements

### Requirement: Enforce AgY readiness before portable launch

executeRotation for herdr, herdr-core and orca and buildAgentLaunchCommand for plain terminals SHALL apply the delivery-wiki-readiness static checks to the target homes for the resolved AgY agent, regardless of passive discovery. Derive exemptions only from actual emitted options. Reject blocked and indeterminate selected modes with matching sanitized reason codes before pane creation, successor submission, pointer delivery or predecessor retirement.

#### Scenario: Selected mode controls the launch
- **WHEN** request-review, excluded workspace trust or disabled sibling access is the only restriction
- **THEN** interactive preparation fails and a launch emitting --dangerously-skip-permissions passes this check
- **AND** no --add-dir exemption is inferred or derived from pointer text

#### Scenario: Both modes refused
- **WHEN** a hook prompts, strict applies, a Supervisor action matches ask or deny, or any required input is unverifiable
- **THEN** each adapter stops without terminal mutation and the builder returns no usable command even when passive discovery skipped AgY

#### Scenario: Preserve existing launch controls
- **WHEN** the selected mode is ready or the agent is not AgY
- **THEN** existing policy, adapter and custody checks still apply and non-AgY preparation does not inspect AgY settings
