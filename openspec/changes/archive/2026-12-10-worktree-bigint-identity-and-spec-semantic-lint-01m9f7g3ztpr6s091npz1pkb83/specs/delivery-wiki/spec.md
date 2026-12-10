## MODIFIED Requirements

### Requirement: Protected brief claim leases
Wiki SHALL store public-identity claim records/authors/committers at `claims/<change_id>/<epoch>-<nonce>-<seq>.json` on canonical wiki remote refs/heads/claims; highest (epoch, seq) wins
#### Scenario: Verify protection
- WHEN claim pre-write/online protection check
- THEN gh api verifies protected:true, `target: branch`, `enforcement: active` rulesets, matching conditions.ref_name.include/exclude, effective deletion/non_fast_forward, no required checks/PRs, bypass_actors:[], current_user_can_bypass:never; non-GitHub/incomplete proof: pending-unverifiable
#### Scenario: An append competes for the ledger tip
- WHEN acquire/renew/steal/revoke/release/GC loses remote append CAS
- THEN bounded jitter retry only on unchanged change path; same-change contention claim-lost; keep records/terminal events
#### Scenario: A holder resumes after a lost acknowledgment
- WHEN private Git common-dir checkpoint replay, exact nonce/epoch
- THEN adopt uncertain push only on observed tip/pending OID match; audit intervening change commits; foreign append/rewrite/missing held record: claim-lost
#### Scenario: A lease is observed or renewed
- WHEN record check/eligible renewal, custody unchanged
- THEN enforce schema/time order/versioned TTLs: 2h working/publication, ≤24h blocked; independent remote clock/15min skew/explicit override if missing. Supervisor checks ≤30m apart; failed renewals at risk until expiry
#### Scenario: A claim needs recovery
- WHEN claim expires in Now/after unpublished shipment, revoked or ends in Now with push/open PR
- THEN require operator card bound to observed OID/successor/branch/PR; log/recover pushes, reuse open PRs, rebuild local proof; auto-replace/log only expired Parked/Later/Next leases without in-flight work
