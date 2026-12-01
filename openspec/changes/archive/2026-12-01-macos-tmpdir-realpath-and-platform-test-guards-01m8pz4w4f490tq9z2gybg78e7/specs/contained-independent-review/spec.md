# macOS Direct-CLI reviewer settlement

## ADDED Requirements

### Requirement: Settle the original macOS reviewer under the hard no-fork limit

The macOS Direct-CLI supervisor SHALL prove that the reviewer cannot create processes before executable admission and apply the hard limit before client exec. It SHALL settle the exact original child and both capture pipes within the held time and resource bounds.

#### Scenario: An admitted no-fork reviewer exits
- **WHEN** the original unprivileged reviewer exits while Darwin group signaling reports an ambiguous permission observation
- **THEN** the supervisor uses the directly owned child exit and capture pipe settlement to determine completion
- **AND** it does not signal a numerically matching group on the no-fork route.

#### Scenario: A no-fork reviewer exceeds its deadline or is canceled
- **WHEN** the original child has not settled at a declared stop
- **THEN** the supervisor terminates only the still-owned child, retains the actual outcome, and reports settlement only after reaping and complete capture.

#### Scenario: Required containment or settlement cannot be established
- **WHEN** the process-creation denial probe or hard limit fails, the original child cannot be reaped, or its capture pipes remain unsettled
- **THEN** the review is refused or remains incomplete
- **AND** permission errors do not establish group absence on a route where descendants are possible.
