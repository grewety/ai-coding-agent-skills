## MODIFIED Requirements

### Requirement: Exact data-only review requests

Versioned requests SHALL pin manifest, fresh independent session and exact plan/candidate. Only trusted local pins set executable/settings.
#### Scenario: Prepare/check
- **WHEN** preparing/checking offline
- **THEN** check candidate/closure diff, exact base/plan/candidate IDs, assignments and approved gates/attachments. For approach review, check the full plan inventory, pinned charter, packet and ledger instead of the candidate/closure diff.
#### Scenario: Unsafe export
- **WHEN** invalid/stale/unapproved/suspect/symlinked/unsafe input
- **THEN** stop prelaunch. Report failure without leaking suspect bytes
#### Scenario: Oversized diff
- **WHEN** packets split
- **THEN** cover all diff entries/required files. Missing, failed or inconsistent packets bar acceptance
#### Scenario: Request authority
- **WHEN** given commands/args/credentials/env/access overrides/unrelated paths
- **THEN** reject invalid requests. Trusted settings govern admitted data

### Requirement: Approach containment limitation classification
Charter review SHALL classify read-only shell/external rehash restrictions as a declared containment limit, not a packet gap.
#### Scenario: Read-only sandbox
- **WHEN** declared read-only sandbox bars shell or external files
- **THEN** log containment without packet repair
#### Scenario: Missing input
- **WHEN** required export input missing
- **THEN** follow packet-gap rules
