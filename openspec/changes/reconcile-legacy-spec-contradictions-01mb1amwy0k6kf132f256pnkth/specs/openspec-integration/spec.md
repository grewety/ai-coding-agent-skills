## MODIFIED Requirements

### Requirement: Complete-package security acceptance
All nine complete packages listed in `CONTRIBUTING.md` SHALL pass unchanged trusted community scans and negative controls within the grant. Forbid exclusions, suppression, bypass and prototype-only scans.
#### Scenario: Safe prototype but blocked distribution
- WHEN prototype passes, full package fails
- THEN no acceptance, keep failures
#### Scenario: Clarified authorization wording
- WHEN scanner flags issue authority
- THEN need adoption+bounded issue writes; no other install/planning effects
#### Scenario: Candidate acceptance evidence
- WHEN candidate
- THEN verify inventory/versions/docs/full scans/native Linux/macOS/Windows/independent exact-candidate review. Bar native proof gaps/open findings/simulation/release substitutes

### Requirement: Synchronized Direct-CLI review distribution
Workflow SHALL default to one Direct-CLI route, sync setup/docs for both complete skills and Claude bundles, keep pins.
#### Scenario: Verify the exact build and documentation inventory
- WHEN exact candidate
- THEN check exports/shared bytes/versions/links/runnable examples. Sync README/root+skill contracts/Claude+OpenSpec install/workflow/review config/backends/worker runtime/reviewer/runbook/tutorial. Warn at 38,250 UTF-8 bytes and fail above 45,000 for each current and projected spec. Keep archives/essential documented retired receipt refs
#### Scenario: Review governed by an existing plan parent
- WHEN original parent pins plan/run/finish reviewer
- THEN keep exact policy/pins/captures/zero-waiver checks/authority. Defaults need adoption. Migration blocks admission/finish: verify/keep minimal exact field, document where used. Bar mixed/unknown replay schemas
