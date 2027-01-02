## ADDED Requirements

### Requirement: Admit Core batches before mutation
Before effects the Supervisor SHALL validate the full ordered `--wave-launch` or `--batch-grant` request. Advice, selection, files and triggers grant no authority.

#### Scenario: Last slot conflicts
- **WHEN** any launch lacks confirmed project and wave selection, verified checkout and base, current brief identity, applicable live leases and claims, readiness or separate phase authority
- **THEN** reject the whole wave before effects
- **AND** reject unresolved overlap after verified parallel_companions exceptions in overlap-check against peers and all active Now Drivers

#### Scenario: Single Wave-Train wave consumption
- **WHEN** checking `--wave-launch` under Wave-Train
- **THEN** require a fresh dedicated `grant_id` at adoption. Reconcile starts with all trusted grant history before counting. Before effects reject mixed routes, missing required starts, conflicting starts and any new `wave_id` at zero balance
- **AND** atomically record each admitted start once before slot effects, preserving sealed `grant.json`. Later slots and authorized recovery reuse that start even at zero

#### Scenario: Preview either mode
- **WHEN** given `--dry-run`
- **THEN** report deterministic actions and pending live checks without subprocesses, writes, claims, sends or readiness grants
- **AND** in preview and execution, `--json` exposes ordered slot outcomes and required follow-up without private paths, payloads, terminal contents or credentials, including on errors

#### Scenario: Ambiguous request
- **WHEN** a request contains unknown or duplicate keys, mixed modes, aliases, arbitrary argv or duplicate targets
- **THEN** reject before effects and return redacted errors in request order with `--json`

#### Scenario: Preview cannot authorize execution
- **WHEN** a grant expires after preview
- **THEN** ignore cached proof, repeat live admission and reject before effects

### Requirement: Recheck each Core slot
Before each slot mutation or launch the Supervisor SHALL recheck active Now inventory, overlap, leases and claims, readiness, worktree state, placement and grants.

#### Scenario: Later slot loses admission
- **WHEN** a new Now conflict appears for slot two after slot one completes
- **THEN** halt before mutating slot two, report slot one as completed, slot two as held and later slots as unattempted, with no rollback or automatic replay

#### Scenario: Interrupted dispatch
- **WHEN** an effect fails or its result is uncertain
- **THEN** stop with a nonzero result distinguishing completed, held and unattempted slots, preserve private evidence and require reconciliation without cleanup or automatic replay
- **AND** after launch or unblock, even if uncertain, require same-turn arming and readback of at most one outstanding monitor per original Driver and request
