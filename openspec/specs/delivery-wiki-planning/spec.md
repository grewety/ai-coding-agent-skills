---
metadata_version: 1
artifact: spec
capability: delivery-wiki-planning
---
# delivery-wiki-planning Specification

## Purpose

Select safe parallel waves, explain constraints and guard backlog changes before dispatch.

## Requirements

### Requirement: Read-only wave recommendations
Deterministic wave-plan SHALL offer project/cap/JSON/prompt/help and rank open Next by stable priority for maximal capped disjoint waves per deps/pairwise overlap/parallel companions
#### Scenario: Safe parallel wave
- WHEN complete disjoint eligible Next
- THEN separate wave from promotable wiki Later notes
#### Scenario: Unsafe or incomplete inputs
- WHEN eligible but no safe pair/full scope/deps
- THEN option 1 top eligible solo, exact clash/missing field, no guesses
#### Scenario: No eligible brief
- WHEN Next empty/blocked
- THEN reason only
#### Scenario: Unmet dependency
- WHEN dependencies unmet even in-wave
- THEN bar concurrency and cite blocker
#### Scenario: Prompt
- WHEN --emit-prompt
- THEN pasteable parallel/solo prompt with verified IDs only after overlap-check incl. Now, else blockers. Missing runbook uses Supervisor skill
#### Scenario: Read-only operation
- WHEN any mode/help/error
- THEN keep briefs/issues/authoritative Git, opt-in online refresh only private mirror/cache

### Requirement: Priority-aware safe wave planning
Favor eligible loop fixes in maximal dep/overlap-safe disjoint waves. Planner SHALL suggest concrete coarse-path splits, no grants
#### Scenario: Improvement competes with feature
- WHEN eligible loop fix vs feature
- THEN favor fix if safely disjoint; show clash/split options

### Requirement: Structured wave handover
Planner SHALL emit compact structured IDs/proof/tentative advice; no dispatch/Git edits
#### Scenario: Handover requested
- WHEN requested
- THEN hints; no grants/waivers

### Requirement: Offline backlog audit

The wiki SHALL report age, lane counts, wave order, dependencies, overlapping scope and possible supersession across Next, Later and Parked without writing. Prerequisites include both `depends_on` and links in dependency or prerequisite sections. Only verified Shipped evidence releases prerequisites.

#### Scenario: Review candidates

- **WHEN** a Later brief has all dependencies shipped and a Next brief has an unresolved prerequisite
- **THEN** the audit identifies the promotion candidate and the blocked brief with its unmet IDs
- **AND** it reports overlapping Next or Later pairs, shared supersession targets and identical paths in recent shipments for human verification

#### Scenario: Checkout unavailable

- **WHEN** the bound product lacks a clean checkout of its verified default branch
- **THEN** the audit reports the unavailable comparison and retains the other findings
- **AND** when available, comparison with the verified default branch reports missing declared paths

### Requirement: Guarded backlog changes

The wiki SHALL restrict drop and reprioritization to unique backlog identities, support SHA-256 preconditions, write-free previews and scoped local commits, and check vault invariants before success. The portable starter SHALL support upgrades from the previous complete inventory.

#### Scenario: Delete on supersede

- **WHEN** an operator drops a brief with an optional verified active or shipped replacement
- **THEN** Git stages only its deletion without producing shipment evidence
- **AND** active Now work, missing or ambiguous identities, open dependents and incoming wikilinks prevent removal with actionable diagnostics

#### Scenario: Revise the queue

- **WHEN** the operator changes priority or prerequisites
- **THEN** the wiki rejects invalid integers, unknown dependencies, self references, cycles and stale digests
- **AND** a valid edit atomically updates the selected fields and UTC date, preserves unrelated bytes and previews the refreshed ranking
