## ADDED Requirements

### Requirement: Operator wave decision

The Supervisor SHALL invoke `wave-plan --json` when asked to plan the next wave or resuming with an empty now lane, and present a numbered Decision Card. With a target, option 1 SHALL show the recommendation and observation track, option 2 the top single brief, and option 3 inspection or adjustment. A digit SHALL select an available choice. Without an eligible brief, offer inspection without a dispatch target. Planning and selection SHALL NOT launch Drivers or confer phase authority.

#### Scenario: Select a recommended wave

- **WHEN** the operator selects option 1
- **THEN** the Supervisor rechecks current evidence, confirmation and applicable phase grants before any dispatch

#### Scenario: No safe parallel wave

- **WHEN** the planner recommends the sequential fallback because no safe parallel wave can be recommended
- **THEN** the card presents the sequential recommendation and exact blocker without presenting unsafe concurrent work as launchable

#### Scenario: Excluded overlap alongside a safe wave

- **WHEN** briefs A and B are disjoint, brief C overlaps A, and the planner recommends A and B
- **THEN** option 1 retains A and B and displays C's overlap blocker

#### Scenario: No dispatch target

- **WHEN** the planner returns an empty recommendation because the next lane is empty or all next briefs are blocked
- **THEN** the card reports the reason and offers inspection without a selectable dispatch target
