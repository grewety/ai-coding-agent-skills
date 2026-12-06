## ADDED Requirements

### Requirement: Order wave publication

The Supervisor SHALL serialize publication and reconcile one protected archive after all wave implementation merges.

#### Scenario: Wave closeout

- **WHEN** wave candidates are prepared in parallel
- **THEN** rebase locally onto the verified target, renew exact-head gates and review, publish with `Refs #<issue>` and verify merge before publishing the next candidate.
- **AND** require batch authority and per-member acceptance for wave closeout.

## MODIFIED Requirements

### Requirement: Operator wave decision

On request or empty-now resume, the Supervisor SHALL run `wave-plan --json` and show a numbered Decision Card. With a target, digits select available options: 1 recommendation and observation track, 2 top single brief, 3 inspection or adjustment. Selection grants no launch or phase authority.

#### Scenario: Select a recommended wave
- **WHEN** option 1 is selected
- **THEN** recheck live evidence, confirmation and applicable grants before dispatch.

#### Scenario: No safe parallel wave
- **WHEN** the planner recommends sequential work
- **THEN** show that fallback and exact blocker without offering unsafe launches.

#### Scenario: Excluded overlap alongside a safe wave
- **WHEN** A and B qualify and C overlaps A
- **THEN** option 1 retains A and B and shows C's blocker.

#### Scenario: No dispatch target
- **WHEN** the next lane is empty or blocked
- **THEN** report why and offer inspection without a dispatch target.
