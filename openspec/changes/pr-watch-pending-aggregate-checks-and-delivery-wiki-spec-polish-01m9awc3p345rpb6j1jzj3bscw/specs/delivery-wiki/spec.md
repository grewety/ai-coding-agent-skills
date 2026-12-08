## MODIFIED Requirements

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers on canonical wiki remote `refs/heads/claims` at `claims/<change_id>/<epoch>-<nonce>-<seq>.json`; highest `(epoch, seq)` wins.
#### Scenario: Verify protection
- WHEN preparing claim write or checking protection online
- THEN verify `protected: true`; via `gh api` require rulesets `target: branch`, `enforcement: active`, matching `conditions.ref_name.include/exclude`, effective `deletion`/`non_fast_forward`, no required checks/PRs, `bypass_actors: []`, `current_user_can_bypass: never`
- AND return `pending-unverifiable` for non-GitHub remotes or incomplete evidence
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN retry with bounded jitter only if change path is unchanged; same-change contention is `claim-lost`
- AND retain all records and terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN holder replays private Git common-directory checkpoint and exact nonce/epoch
- THEN adopt uncertain push only when observed tip equals pending OID
- AND audit intervening change commits; foreign append, rewrite or missing held record yields `claim-lost`
#### Scenario: A lease is observed or renewed
- WHEN validating record or renewing renewable state against unchanged custody
- THEN enforce schema, timestamp order and versioned TTLs: 2h working/publication, ≤24h blocked
- AND use independent remote clock with 15min skew; missing clock needs explicit override
- AND Supervisor checks at least every 30min; failed renewal is at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, is revoked or ends in Now with push/open PR
- THEN require operator card tied to observed OID, successor, branch and PR evidence
- AND log/recover from pushed state, reuse open PRs and rebuild local evidence
- AND automatically replace only expired Parked/Later/Next leases with no work in flight and log it
