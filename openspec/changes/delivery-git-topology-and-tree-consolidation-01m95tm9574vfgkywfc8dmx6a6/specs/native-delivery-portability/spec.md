## ADDED Requirements

### Requirement: Invocation-scoped delivery Git verification

Delivery verification SHALL share only bounded immutable Git reads within one invocation. Shared results SHALL bind the verified physical object store, object format, common configuration content and exact object identities. Verification SHALL read live topology and custody at each trust boundary and discard shared results when the binding changes.

#### Scenario: An exact-object read repeats in one invocation

- **WHEN** a delivery verifier repeats a bounded tree or history read against the same verified immutable identity
- **THEN** it may reuse an equivalent result and SHALL preserve tree modes, path matching, byte bounds, ancestry, parent order and evidence digests
- **AND** a later invocation SHALL establish its own binding and reads

#### Scenario: Live topology or common configuration changes during verification

- **WHEN** common Git configuration changes or a replace ref, graft or store change appears at a verification boundary
- **THEN** the verifier clears shared results and rejects the affected verification
- **AND** the same protection applies on fast and uncached Git paths

#### Scenario: Git supplies a supported unusual layout

- **WHEN** a repository uses an object-store symlink or cannot qualify for shared verification reads
- **THEN** the uncached Git path verifies the layout with the existing custody and exact-head checks
- **AND** unsupported or ambiguous state, forged gates and stale evidence still fail closed

### Requirement: Matched evidence for delivery performance claims

Delivery Git launch reduction claims SHALL use matched baseline and candidate counts by command and source site and aggregate V8 line, branch and function coverage parity on each of Windows, macOS and Linux. Before finish, a delivery performance change with hosted timing targets SHALL demonstrate the required improvement in matched hosted runs, pass full hosted tests and build on all three systems, and pass applicable security verification.

#### Scenario: A delivery change claims fewer Git launches

- **WHEN** a delivery performance change claims fewer Git launches
- **THEN** matched baseline and candidate measurements report delivery Git launches by command and source site
- **AND** aggregate V8 line, branch and function coverage meets or exceeds the matched baseline separately on Windows, macOS and Linux

#### Scenario: A delivery change claims lower native CI wall time

- **WHEN** a delivery performance change requires a material hosted CI improvement for acceptance
- **THEN** matched baseline and candidate runs demonstrate the required wall-time improvement on each named runner class
- **AND** finish acceptance requires successful full hosted tests and build on Ubuntu, macOS and Windows and a passing Aikido check under the applicable authority
