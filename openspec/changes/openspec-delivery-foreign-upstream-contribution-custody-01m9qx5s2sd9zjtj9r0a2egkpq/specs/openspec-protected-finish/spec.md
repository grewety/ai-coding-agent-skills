## ADDED Requirements

### Requirement: Verify maintainer integration against a contributed submission

External-upstream finish SHALL verify the latest approved submission, exact merged PR head, explicit merge, squash or rebase strategy, complete landing range and ancestry of integrated in verified. It SHALL require all declared gates on a clean detached verified checkout before archive and retain task completion, promotion, immutable relocation and receipt-only successor checks.

#### Scenario: Maintainer squashes while upstream advances
- **WHEN** the verified PR lands as a squash and unrelated upstream paths differ before and after the integration
- **THEN** a verified integration and passing target gates permit archive without requiring submitted-head ancestry or whole-tree equality

#### Scenario: Inspect every replayed commit
- **WHEN** an intermediate rebase commit adds a nested delivery file and the last commit removes it
- **THEN** closeout rejects the entire integration even when the final tree appears clean

#### Scenario: Reject uncertain integration
- **WHEN** strategy is missing or unknown, PR evidence refers to another head, integrated is outside verified history, or gates ran on an attached, dirty or different checkout
- **THEN** archive and receipt creation are blocked

#### Scenario: Ordinary merge
- **WHEN** a merge commit matches both recorded parents, reviewed changes and PR evidence and passes containing-target gates
- **THEN** the same external-upstream archive checks apply as for squash and rebase
