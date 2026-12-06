## ADDED Requirements

### Requirement: Order wave publication

For N ≥ 2, the Supervisor SHALL publish in order and reconcile one protected archive after all merges.

#### Scenario: Wave closeout

- **WHEN** wave candidates are ready
- **THEN** rebase onto the verified target, renew exact-head gates and review, publish with `Refs #<issue>` and verify merge before advancing.
- **AND** require batch authority, fresh independent read-only Direct-CLI worktree review of the exact closure SHA and per-member acceptance.

## MODIFIED Requirements

### Requirement: Operator wave decision

On request or empty-now resume, the Supervisor SHALL run `wave-plan --json` and show a numbered Decision Card. Options with a target: 1 recommendation and observation track, 2 top single brief, 3 inspect or adjust. A digit SHALL select an available choice. Planning and selection SHALL NOT launch Drivers or grant phase authority.

#### Scenario: Select a recommended wave
- **WHEN** operator chooses 1
- **THEN** recheck live evidence, confirmation and phase grants before dispatch.

#### Scenario: No safe parallel wave
- **WHEN** sequential work is recommended
- **THEN** show the fallback and exact blocker, omitting unsafe launches.

#### Scenario: Excluded overlap alongside a safe wave
- **WHEN** A and B qualify and C overlaps A
- **THEN** option 1 lists A, B and C's blocker.

#### Scenario: No dispatch target
- **WHEN** the next lane is empty or blocked
- **THEN** give the reason and offer inspection only.
