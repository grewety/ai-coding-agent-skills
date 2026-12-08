## MODIFIED Requirements

### Requirement: Exact candidate and bounded planning verification
Guards SHALL check ignored inputs and clean disposable exact-SHA gates, share finite plan file/entry/byte/depth/output bounds and verify safe custom identity at draft/freeze/review/readback/archive.
#### Scenario: Candidate context contamination
- WHEN ignored inputs are unapproved or checkout/evidence SHA mismatches
- THEN reject pending a clean isolated exact-candidate run
#### Scenario: Inventory budget exceeded
- WHEN aggregate bounds or safe full reads fail
- THEN reject without partial digest or planted fallback
#### Scenario: Intent-Driven artifact
- WHEN custom schema emits safe regular file such as `adr/0001-decisions.md`
- THEN bind matching draft/commit inventories, independent review, exact plan hashes and mode approval. Any inventory change voids identity. Preserve relative paths/bytes in archive
#### Scenario: Excluded or unsafe inputs
- WHEN change contains `evidence/`, hidden paths except root `.openspec.yaml`, aliases, links or non-regular entries
- THEN exclude evidence/hidden paths from approval/exports, refuse unsafe inputs and retain approved inventory rules/digest

### Requirement: Guard ignored dependencies and bound inventory loading
Guards SHALL refuse unapproved ignored inputs and cap contributor planning files/bytes.
#### Scenario: Ignored dependency override
- WHEN an ignored override is unapproved, such as `node_modules`
- THEN refuse verification
#### Scenario: Approved generated output
- WHEN generated output passes safe-path checks
- THEN allow only approved output
#### Scenario: Oversized contributor inventory
- WHEN inventory overflows or bounded read fails
- THEN refuse without partial data
#### Scenario: Inventory within bounds
- WHEN complete inventory fits
- THEN preserve identity and coverage

### Requirement: Archive and candidate CLI help
Both CLIs SHALL support `--help` and require `--repo` to name a Git worktree root. Archive defaults to CWD and gives a bootstrap hint before mutation if deps are missing. Candidate defaults to its script checkout.
#### Scenario: Discover local CLI usage
- WHEN passed `--help`
- THEN print usage to stdout and exit zero before dependency load, checkout inspection or writes

### Requirement: Candidate headroom reporting
Candidate JSON SHALL retain `warnings` and package/size `headroomAlerts`. Project UTF-8 archive size per delta and combine passing deltas. Warn at 38,250, fail above 45,000. Reject CI publish pin, shard coverage and guide test-path drift. Scoped linked-worktree Drivers SHALL follow `AGENTS.md` targeted gates.
#### Scenario: Headroom targets met
- WHEN package/size warnings are absent
- THEN `headroomAlerts` is empty

#### Scenario: Detect pre-push drift
- WHEN a projection hits a bound, matrix drifts or root/top-level docs name an absent test
- THEN report spec, matrix or guide path

#### Scenario: Resolve guide-relative test links
- WHEN active guides link tests via `./` or `../`
- THEN resolve from guide directory

#### Scenario: Read matrix assertions from JavaScript
- WHEN matrix tests include comments/quotes
- THEN preserve token boundaries and compare static assertions with CI matrix
