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

### Requirement: Equivalent native fixture process reduction

Launch reductions SHALL preserve behavior, evidence custody, exact-head checks and private home, temp and Git isolation. Every packaged CLI entrypoint SHALL retain a passing and a rejecting real-process smoke test. Git batching and sharing SHALL use immutable inputs within one verification invocation. Live topology, ACL, path and checkout checks SHALL always be read fresh.

#### Scenario: An equivalent fixture path runs in process

- **WHEN** a fixture executes through an exported command, consumes reused setup data or exercises a batched production Git read
- **THEN** the same positive and negative behavior and custody checks run with private inputs and exact repository identities
- **AND** executable transport, native lifecycle and CLI smoke checks still exercise real processes

#### Scenario: Native runner evidence is compared

- **WHEN** the candidate is evaluated for fixture process reduction
- **THEN** matched baseline and candidate runs on the same runner class per OS support any launch-reduction claim with subprocess counts and wall times
- **AND** the serial control passes and, separately on Windows, macOS and Linux, each candidate aggregate V8 line, branch and function coverage measure meets or exceeds its host baseline with matching instrumentation and inventory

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

### Requirement: Isolated direct review test execution

Synthetic review and ledger fixtures SHALL support direct Node test execution on native platforms with private temporary storage and configuration discovery confined to synthetic data.

#### Scenario: An inherited temp directory has shared permissions

- **WHEN** a ledger fixture runs directly with an ordinary host temp directory
- **THEN** its scratch directory has owner-only access and passes the real ledger custody checks

#### Scenario: Temp is nested under a profile containing Grok configuration

- **WHEN** a synthetic Grok fixture runs directly with temp below a home containing a Grok configuration directory
- **THEN** synthetic runtime discovery completes without inspecting that profile's Grok directory
- **AND** unexpected Grok configuration inside the fixture still triggers the existing refusal

### Requirement: Dedicated store binding for linked worktrees

The lifecycle CLI SHALL propagate a verified primary binding as a private ignored binding to the same external store with the canonical linked project path.

#### Scenario: Create and retire
- **WHEN** a bound checkout creates and later retires a linked worktree
- **THEN** creation reports propagation and retirement cleans the untracked local pair without changing the primary binding or store

#### Scenario: Unsafe local state
- **WHEN** a binding is malformed, linked, mismatched or overlaps a checkout, or retirement encounters unexpected local content
- **THEN** the operation fails without deleting that content

### Requirement: Verify resident Windows record custody

Verification of a resident Windows private record reader SHALL demonstrate fresh custody decisions, isolated replies and bounded cleanup. Performance evidence SHALL count cold PowerShell launches per process alongside matched hosted elapsed time.

#### Scenario: A warm reader observes changed custody
- **WHEN** a private directory or leaf passes and its owner becomes unauthorized or an explicit or inherited Allow grants another principal access
- **THEN** the next probe on the same reader rejects the target
- **AND** restoring safe custody permits a fresh probe while a reparse point on the leaf or any directory ancestor still causes rejection

#### Scenario: The reader loses synchronization
- **WHEN** a request stalls, the transport fails, output is malformed or unsolicited, or the system root changes
- **THEN** the affected request fails closed and the reader is retired within bounded time
- **AND** no late reply can authorize a subsequent probe

#### Scenario: A short-lived caller exits
- **WHEN** a Windows caller exits with an idle or stalled reader
- **THEN** the caller exits within a bounded interval and verification finds no surviving PowerShell child
- **AND** importing the module alone or using POSIX custody starts no reader

#### Scenario: Repeated checks amortize startup
- **WHEN** baseline and candidate run the same tick suite on the same Windows runner class
- **THEN** measurements show reduced elapsed time and fewer cold launches for repeated healthy checks
- **AND** counts include the first startup in each short-lived tick process
