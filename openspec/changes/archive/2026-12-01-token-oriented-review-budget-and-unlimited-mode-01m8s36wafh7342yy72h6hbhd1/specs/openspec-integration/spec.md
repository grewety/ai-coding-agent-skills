## MODIFIED Requirements

### Requirement: Bounded paid contained-review authorization
Eligible independent reviews SHALL retain integrated-parent mode, phase and ceiling checks, pinned external host configuration and durable accounting. Support automatic and separately granted explicit launches; newly adopted budgets use tokens or explicit unlimited mode, and older frozen authority retains its pinned rules.

#### Scenario: Default mode and configured ceilings
- **WHEN** the verified integrated parent selects a budget policy
- **THEN** enforce that policy's finite review, packet and applicable token limits or tighter grants across the durable change ledger, including every invocation.

#### Scenario: Concurrent or resumed automatic use
- **WHEN** an eligible automatic launch is proposed
- **THEN** verify exact review identity, phase, host hash and scope, and serialize the applicable bounded accounting before contact; prevent replay and over-allocation.

#### Scenario: Missing or exceeded automatic bounds
- **WHEN** a phase, pin, effective bound or required accounting cannot be verified or is exceeded
- **THEN** refuse launch; only a matching signed extension can raise an eligible cap within the integrated ceiling.

#### Scenario: Single-run authority
- **WHEN** a run uses explicit admission, is a retry, or is governed by inherited single-run policy
- **THEN** require distinct exact authority with the applicable budget and exposure. Review authority cannot grant plan approval, execution, finish or profile updates.

### Requirement: Operator-signed review cap extension
The workflow SHALL accept a host-retained operator-signed grant for an eligible review-count or token-cap extension only against the exact approved plan, change and durable ledger. The extension SHALL operate prospectively within original integrated ceilings and retained scope; existing USD grants retain their pinned interpretation.

#### Scenario: Extend a partially consumed cap
- **WHEN** the host verifies signature, grant identity, validity window, frozen plan and digest, change, execution authority, ledger identity and requested eligible cap
- **THEN** record the extension once and apply it prospectively within integrated ceilings, preserving prior accounting, uncertainty, restrictions and exact-candidate evidence.

#### Scenario: Refuse invalid or competing extensions
- **WHEN** authority, identity, ledger binding or caps are invalid, stale, replayed, ambiguous or exceed permitted bounds
- **THEN** refuse any increase, serialize competing claims, and stop on unavailable budget; retries still need applicable authority.

### Requirement: Prospective review budget defaults
Newly adopting policy SHALL declare a token or unlimited budget and finite packet or round guard. A two-round convergence guard is the default, with tighter held limits honored. Earlier policy retains its original ceilings.

#### Scenario: Tighter grant
- **WHEN** the current operator grant sets a lower applicable limit
- **THEN** the lower limit governs all launches and settlement.

#### Scenario: Legacy frozen plan
- **WHEN** a plan was frozen under a USD-based integrated policy
- **THEN** replay and remaining authority retain that policy rather than silently converting or resetting its ledger.
