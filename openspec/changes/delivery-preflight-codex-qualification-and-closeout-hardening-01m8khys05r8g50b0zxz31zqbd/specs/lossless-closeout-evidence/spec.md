## ADDED Requirements

### Requirement: Explicit direct-edit closure custody
Closure evidence SHALL support an explicitly authorized direct-edit disposition that verifies exact candidate and integrated merge identity, independent review report and status hashes, and integrated gate hashes without manufacturing protected-finish checkpoints.

#### Scenario: Verified direct-edit custody
- **WHEN** the operator explicitly authorized that disposition and all exact candidate, merge, review, gate and ancestry evidence verifies
- **THEN** the archive receipt records the actual route and evidence and remains replayable independently.

#### Scenario: Missing custody or authority
- **WHEN** authorization, required hashes, identity, ancestry, zero-waiver coverage or evidence is missing, inconsistent or unverifiable
- **THEN** closure is rejected and no protected-finish checkpoint is inferred.

### Requirement: Settle all observed PR checks
PR watch SHALL offer a bounded settle-all mode that waits for every required in-flight check before reporting a consolidated result for the exact head.

#### Scenario: Failure while other checks run
- **WHEN** one required check fails while another is still pending
- **THEN** watch continues until all required checks reach terminal states or the deadline expires, and reports their combined outcomes including verify, Aikido: check code and Aikido: Deep Review when required.

#### Scenario: Uncertain or changed PR
- **WHEN** the head changes, a required check is absent or unknown, or the deadline expires
- **THEN** watch reports the relevant blocked or timeout state without claiming success or authorizing a retry or merge.
