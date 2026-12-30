---
metadata_version: 1
artifact: spec
capability: delivery-wiki-recap
---
# delivery-wiki-recap Specification

## Purpose

Review completed waves using verified recap inputs, friction records and reproducible drift evidence.

## Requirements

### Requirement: Evidence-based wave recap
Runtime SHALL audit saved checks/friction for structured recaps/scoped fixes; explicit recap/brief write flags
#### Scenario: Friction audit without write flags
- WHEN proved receipt retries/CLI/schema errors/shell startup races/near caps/overlaps
- THEN link metrics/candidates to proof; no Git/wiki edits
#### Scenario: Governance and operational observations
- WHEN governance/ops findings
- THEN human-required governance Later briefs; pair ops tips/Later candidates
#### Scenario: Missing friction log distinguishes unavailable from zero
- WHEN cited closed-wave log lost/unreadable
- THEN cite log; retry count unknown
#### Scenario: Complete friction log with zero retries
- WHEN complete readable log: 0 retries
- THEN measured 0 + source

### Requirement: Offline wave drift audit
Wiki SHALL request canonical capabilities deterministically in shipped wave brief scope, accept cited results without product edits and stage only confirmed drift with explicit brief authority.
#### Scenario: Select a wave
- WHEN wave has shipped_change_ids without audit flag
- THEN request each shipped capability once, ignore `none`, include untouched specs only with explicit --all-specs
#### Scenario: Cite missing behavior
- WHEN implementation missing
- THEN accept requirement citation with real line in intended tracked module
#### Scenario: Reject unsafe evidence
- WHEN any summary fails hygiene
- THEN reject even in read-only preview, no recap/brief, redact errors
#### Scenario: Reconcile results
- WHEN writer gets confirmed cited findings
- THEN retain in recap, quote checked summary linewise per new Later brief, deduplicate Now/Next/Later under writer lock
#### Scenario: Fail closed
- WHEN scope or product binding uncertain, responses incomplete or findings/citations invalid
- THEN stop before staging drift briefs
#### Scenario: Identify a malformed brief
- WHEN drift writer cannot read or verify a Now/Next/Later brief
- THEN stop before staging drift briefs, report vault-relative path
#### Scenario: Clean audit
- WHEN all requests clean
- THEN no drift briefs

### Requirement: Recap inputs
The wiki SHALL print matching v1 templates without writes and default new briefs to `scope_specs: none`.

#### Scenario: Empty scope
- WHEN frontmatter or prose declares `none`
- THEN overlap checks ignore it.

#### Scenario: Bad evidence
- WHEN verification, friction or shipped scope fails
- THEN report bad fields, expected formats and fixes for missing `scope_specs` without values or private paths.

### Requirement: Shadow-store drift snapshots
Wiki SHALL audit a verified shadow store from clean vault Git HEAD, projecting project OpenSpec paths as canonical paths and retaining product code evidence. Dirty or unverifiable vaults SHALL fail closed.

#### Scenario: Audit shadow capabilities

- WHEN a shadow project requests shipped capabilities or all specs
- THEN requests SHALL use vault HEAD as store_head and validate spec and product code citations
- AND archived retirement evidence SHALL be resolved from the same vault HEAD
