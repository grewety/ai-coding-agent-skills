## MODIFIED Requirements

### Requirement: Read-only wave recommendations
Deterministic wave-plan SHALL offer project/Driver cap/JSON/prompt/help; check open Next/deps/pairwise overlap/parallel companions; recommend maximal safe disjoint capped waves; stable priorities/exact blockers/separate promotable wiki Later observations
#### Scenario: Safe parallel wave
- WHEN eligible Next: full metadata, met deps, no pairwise overlap
- THEN recommend wave/separate observations per wave-plan
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible brief lacks safe pair or full scope/dep metadata
- THEN option 1: top eligible sequential brief, exact overlap/missing field; no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN unmet deps incl. among proposed Driver briefs
- THEN block concurrent launch, name blocker
#### Scenario: Read-only operation
- WHEN supported mode/help incl. errors
- THEN keep briefs/issues/authoritative Git; opt-in online refresh only for private mirror/cache

### Requirement: Diagnose pre-dispatch readiness offline
Doctor SHALL flag missing Git author ID/deps, separate offline auth skip/online checks; opt-in readiness lint: unusable scope/unsequenced Next skill/capability overlap
#### Scenario: Fresh host
- WHEN effective Git name/email unset or declared deps lack node_modules
- THEN flag missing ID/deps pre-dispatch
#### Scenario: Conflicting next briefs
- WHEN doctor/wave-plan lint: dep-independent Next skill/capability overlap
- THEN warn pair/overlap; separate absent path vs declared new file with existing parent
#### Scenario: Shared category file
- WHEN disjoint Next briefs share category file (`skills/<domain>/AGENTS.md` example)
- THEN file overlap only, no skill package overlap
#### Scenario: No online opt-in
- WHEN reconcile/doctor/overlap-check lack online opt-in
- THEN no network; doctor reports auth skip (no gh), suggests --online
#### Scenario: Offline baseline object is missing
- WHEN offline partial-clone doctor lacks tracked baseline blob
- THEN unverifiable baseline; no Git transport
#### Scenario: Requested GitHub authentication check
- WHEN doctor --online
- THEN gh auth status success or actionable error/startup warning
#### Scenario: Online option discoverability
- WHEN doctor/reconcile help
- THEN list --online

### Requirement: Roster-backed custody and publication
Wiki SHALL verify roster handles/brief owner on canonical default branch; Supervisor renews for holder; Drivers cannot claim
#### Scenario: Ownership or lane changes
- WHEN create/move/ship brief or change owner
- THEN roster-check new owners, skip Shipped/unowned Later; bar direct Next/Now creation. Move/ship need live matching custody/local CAS; Later exit needs operator-confirmed bootstrap. wiki-check/pre-commit compare staged/working owners to `git show <shared-ref>:<path>`; need proved matching custody or bound operator card
#### Scenario: Dependencies and publication change
- WHEN claim admission/promotion/shipment/dependent dispatch
- THEN transitive deps: valid shipped brief on shared main, proved merges or proved explicit absence of declared PRs, shipped commit reachable from target default branch. Missing/duplicate/cyclic/unverifiable proof pending, proved regression dependency-blocked; allow renew/release; publication-pending until proved; refuse published-work claims
#### Scenario: An authorized publication is imminent
- WHEN imminent wiki/product push/PR merge
- THEN recheck custody/deps online now; refuse lost/unverifiable custody

### Requirement: Configuration overview
CLI SHALL summarize confirmed init config; on-demand detail: provenance/hooks/project pointers/local env/note compliance/optional workspaces/offline checks
#### Scenario: Finish initializing a vault
- WHEN approved init writes
- THEN brief Configuration Overview Report + detail command
