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

#### Scenario: Delivery process savings are evaluated

- **WHEN** the delivery candidate is evaluated against its implementation parent
- **THEN** matched native evidence reports delivery Git launch counts by command and source site, wall time and complete per-host aggregate V8 coverage
- **AND** performance acceptance requires a delivery Git launch reduction greater than 50% in the matched Task-Guided PR-fix receipt benchmark and line, branch and function parity separately on Windows, macOS and Linux
