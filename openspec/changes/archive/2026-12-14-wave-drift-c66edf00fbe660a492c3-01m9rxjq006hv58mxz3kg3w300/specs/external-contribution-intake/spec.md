## MODIFIED Requirements

### Requirement: Reverify retained decision proof

At every read, brief-move, wave-plan, wiki-check and contribution-admission dispatch preflight SHALL reverify the method-specific proof inside `$RECORDS_ROOT/intake/decisions/<change_id>.json` against current trusted policy, operator, canonical payload and latest revision. Filesystem custody alone SHALL never suffice.

#### Scenario: Ed25519 verification

- **WHEN** the method is ed25519
- **THEN** proof contains only a base64 signature in `proof.signature` verified anew over canonical payload bytes using public_key from the verified operator config whose key digest is bound into admission_policy_sha256

#### Scenario: Bridge verification

- **WHEN** the method is decision-gate-bridge
- **THEN** proof contains exactly card_id, selected_option, channel_binding, responder_binding and ledger_ref
- **AND** the reader verifies the gateway-secret-authenticated ledger entry through the verifier pinned in `$CONFIG_ROOT/intake-operator-key.json`, matching the card, option, both binding hashes, actor and exact payload digest including the tuple and revision

#### Scenario: GitHub verification

- **WHEN** the method is github-approver
- **THEN** proof contains exactly repository, issue_number, kind, id and body_sha256 and kind is `comment` and the reader rechecks the live comment on the bound issue or PR, exact UTF-8 body_sha256, reconstructed payload, freshness and holds under ADR 006
- **AND** offline checks fail closed for this method and for any github-issue-<n> brief

#### Scenario: Exact GitHub directive

- **WHEN** a PROJECT.md trusted_approvers actor posts a decision comment
- **THEN** the login and numeric user ID must match the pin and author association must be OWNER, MEMBER or COLLABORATOR
- **AND** approval requires the entire unedited body to match `/wave-admit evidence=<64-hex> brief=<64-hex> policy=<64-hex> rev=<safe-int>[ security-ack=<64-hex>]` with literal single spaces, lowercase hex, a positive decimal safe integer without leading zeros and no additional text
- **AND** evidence, brief, policy and rev must match evidence_sha256, reviewed_brief_sha256, admission_policy_sha256 and decision_revision respectively
- **AND** the bracketed suffix is present without brackets exactly when security review is required and must match security_ack.paths_sha256
- **AND** the verified creation timestamp binds decided_at and the verb binds status. GitHub revocation proof uses the same tuple with `/hold` in place of `/wave-admit` and still requires the authenticated writer

#### Scenario: Same-user forgery

- **WHEN** a process sharing the operator's OS user alters or forges a record without valid proof, or verification becomes unavailable
- **THEN** brief-move refuses mutation, wave-plan excludes the brief, wiki-check reports failure and dispatch preflight blocks the send even after a previous successful check

#### Scenario: Bound offline decision

- **WHEN** wiki-check finds local intake, its runtime binding and a retained approved or revoked decision
- **THEN** it SHALL reconstruct admissionTuple from the current brief including its body, bound snapshot, trusted policy and verified path inputs and authenticate the canonical payload for the actual status and latest revision
- **AND** it SHALL report intake-admission for missing or inconsistent evidence, operator or policy drift, forged proof, unavailable comparison paths or required live GitHub verification even when local checksums match

#### Scenario: Authentic revocation

- **WHEN** an offline-verifiable revocation matches the current tuple and passes all proof checks
- **THEN** wiki-check SHALL accept its authenticity and the revoked decision SHALL remain ineligible for admission

#### Scenario: Structural validation without a retained decision

- **WHEN** local intake or its runtime binding is absent, or a bound brief has neither decision nor corresponding ledger
- **THEN** wiki-check SHALL preserve existing structural and applicable local evidence checks without requiring decision proof or granting admission
- **AND** ordinary legacy briefs SHALL retain their existing validation
