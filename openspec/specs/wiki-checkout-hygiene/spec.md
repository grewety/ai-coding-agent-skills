---
metadata_version: 1
artifact: spec
capability: wiki-checkout-hygiene
---
# wiki-checkout-hygiene Specification

## Purpose

Keep operational wiki and product primary checkouts available for parallel delivery while retaining durable transitions and private observations.

## Requirements

### Requirement: Durable wiki transition commits

The wiki CLI SHALL offer an opt-in local commit for brief creation, lane moves, shipment and log creation. It SHALL preserve comparison and custody checks, reject conflicting target changes, and validate the transition before committing only its exact paths.

#### Scenario: An unrelated path already has staged changes

- **WHEN** an authorized transition requests a local commit
- **THEN** its commit contains only the transition paths and the unrelated path remains staged

#### Scenario: A target path has pending changes

- **WHEN** an authorized transition requests a local commit over a dirty target
- **THEN** the CLI refuses before changing that target

### Requirement: Private runtime observations

The wiki CLI SHALL store explicitly supplied runtime telemetry in private per-change records and expose it in view and reconciliation without modifying tracked briefs or granting lifecycle authority.

#### Scenario: A Driver records CI progress

- **WHEN** the Driver records runtime state for a selected change
- **THEN** the state is atomically published in its private record and surfaced as an observation

### Requirement: Primary checkout hygiene

The wiki CLI SHALL recognize registered linked wiki checkouts and verify both primary checkouts and their worktree registrations before recommending wave dispatch.

#### Scenario: A primary checkout is dirty

- **WHEN** reconciliation or wave planning inspects an uncommitted or untracked primary change
- **THEN** the command reports the affected checkout and refuses a successful startup result
