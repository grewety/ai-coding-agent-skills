## ADDED Requirements

### Requirement: Terminal adapter capture and process custody

The terminal adapter SHALL bound each worker stream, confine transport writes to the approved canonical capture root, and establish identity-bound process-tree quiescence before publishing or admitting a handoff. Unverifiable safety SHALL fail closed.

#### Scenario: Worker completion leaves descendants
- **WHEN** an attempt completes, times out or violates a limit while owned descendants may remain
- **THEN** the adapter verifies ownership, terminates and waits for the entire owned tree, and positively verifies quiescence before publication or handoff readback
- **AND** uncertain identity or settlement blocks admission without signaling an unrelated process.

#### Scenario: Empty group has uncertain descendant coverage
- **WHEN** a deterministic mock reports an empty process group but cannot establish containment of every descendant from launch through settlement
- **THEN** the adapter fails closed and neither `publishResult` nor `readHandoff` runs.

#### Scenario: Worker output exceeds a stream cap
- **WHEN** stdout or stderr exceeds its explicit byte cap
- **THEN** capture remains bounded in memory and on disk, the excess is handled deterministically, and the attempt cannot be admitted as a successful handoff.

#### Scenario: Transport path is redirected
- **WHEN** a capture target or parent is a symlink, resolves outside the canonical approved root, or its safe identity cannot be verified
- **THEN** the adapter refuses the write and handoff rather than writing outside the approved root.

#### Scenario: Parent binding is unavailable or lost
- **WHEN** a deterministic mock reports that the verified capture root's stable parent binding is unavailable or lost before the first mutating transport operation
- **THEN** the adapter prevents file creation, truncation and handoff
- **AND** the first mutating operation must bind the target to the verified root through stable directory handles with no-follow protection or an equivalent platform guarantee.

#### Scenario: Platform safety cannot be established
- **WHEN** the required process or path safety guarantees cannot be verified on Linux, Darwin or Windows
- **THEN** the adapter fails closed and does not claim successful settlement or handoff.
