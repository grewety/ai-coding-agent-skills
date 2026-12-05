---
metadata_version: 1
artifact: spec
capability: native-delivery-portability
---

# Native Delivery Portability

## Purpose

Keep native test verification and scoped delivery evidence portable across Ubuntu, macOS, and Windows.

## Requirements

### Requirement: Complete native test verification

The repository SHALL run its full test inventory and build on Ubuntu, macOS, and Windows within 20 minutes. Aggregate verification SHALL require success on all three runners. A test MAY skip on a host that lacks its native prerequisites. New or revised skip guards SHALL state their reason. Existing guards MAY remain when their prerequisites are unchanged, including in fixtures owned by another change.

#### Scenario: All three native runners verify a candidate
- **WHEN** repository CI runs for an authorized candidate
- **THEN** all three native runners execute the full inventory with bounded fixture parallelism
- **AND** aggregate verification succeeds only after all three jobs succeed

#### Scenario: A fixture requires a native capability
- **WHEN** a fixture requires Linux kernel facilities such as Bubblewrap or namespaces, a POSIX shell or permission model, or another native capability
- **THEN** it runs where its prerequisites are available and may skip on other hosts

### Requirement: Portable delivery custody and executable discovery

Delivery and review tools SHALL support native canonical paths, trusted executable resolution, private temporary storage and platform-appropriate filesystem durability without weakening private ownership, link refusal, executable trust or containment.

#### Scenario: Native Windows custody checks a long canonical path
- **WHEN** a private review export or probe scratch path requires Windows extended path handling
- **THEN** native ownership and access checks succeed for a verified private path
- **AND** shared, symlinked or junction paths are rejected

#### Scenario: Trusted native tools run cross-platform
- **WHEN** a supported fixture needs Git or Python on its native runner
- **THEN** it uses qualified discovery and rejects executable candidates that fail trust checks

### Requirement: Portable review evidence and recovery accounting

A verified eligible recovery SHALL consume its separate recovery allowance and retain spend and packet accounting. Git-backed carryover SHALL validate exact blob lineage, while generated attachments SHALL remain bound to their sealed export provenance. Security baseline evidence SHALL require successful controls with at least three passing Python tests and preserve the existing scan-result checks.

#### Scenario: Receipt recovery or attachment evidence is replayed
- **WHEN** an eligible recovery is admitted or a generated attachment is cited
- **THEN** recovery does not consume an ordinary round and sealed attachment evidence is excluded from Git-blob carryover
- **AND** recovery ceilings and Git-backed citation checks still apply

#### Scenario: Recovery or attachment provenance cannot be verified
- **WHEN** a caller presents an unverified or ineligible recovery claim or cites a path whose sealed attachment inventory entry is missing or different
- **THEN** the recovery gets no recovery exemption and any independently admitted ordinary attempt counts against the ordinary round limit
- **AND** the unsupported attachment claim is rejected before it can bypass Git-backed citation verification

#### Scenario: Security controls grow
- **WHEN** baseline capture reports more than three passing Python controls and meets the other evidence checks
- **THEN** it qualifies under the same evidence rule as three passing controls
- **AND** fewer controls or unsuccessful controls do not qualify
