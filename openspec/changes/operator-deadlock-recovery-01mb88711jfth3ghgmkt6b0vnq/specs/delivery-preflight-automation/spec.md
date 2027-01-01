## ADDED Requirements

### Requirement: Durable operator recovery decisions
Live delivery, offline replay and Supervisor resume SHALL use one validated decision procedure for planning, implementation and review. Before requesting a decision, expose matching human and JSON views of the stop, binding limits, consumed, held and remaining capacity including time and spend, proposed increments, resulting totals, other blockers and next permitted action.

#### Scenario: Exhausted history
- **WHEN** three corrections and four planning rounds are consumed and a separately integrated and independently verified recovery policy permits two more of each
- **THEN** refuse by default and show proposed ceilings five and six. Apply only after a valid grant, retaining the original identity and usage.
- **AND** deny self-application, unknown, competing or overlapping authority and any attempt to infer additional time, spend, disclosure, Git or publication rights

#### Scenario: Recovery trust inputs
- **WHEN** verifying a recovery decision
- **THEN** reuse the execution extension’s independently operator-pinned public key and require a separately supplied operator-signed revocation snapshot. Reject missing, stale or invalid evidence and revoked decisions.
- **AND** replay only the pinned historical observation offline. Refresh trust inputs for live admission, use and resume.

#### Scenario: Single use across restarts
- **WHEN** concurrent Drivers, a retry or a rotated session present the same decision
- **THEN** atomically bind one consumption to the exact change, phase, reviewed inputs, policy, evidence history, assessment, actions, counts and expiry. Replay the durable outcome without adding capacity twice.
- **AND** stop on missing, forged, revoked, expired, stale or conflicting authority, uncertain custody or exhausted unrelated budgets. Require fresh evidence and a new decision for further increases.

#### Scenario: Publication hold
- **WHEN** any deferred ID lacks independent resolution on the applicable exact inputs, including after a restart or grant expiry
- **THEN** show it open and deny publication and finish. Verified closure removes only this hold and grants no publication authority.
