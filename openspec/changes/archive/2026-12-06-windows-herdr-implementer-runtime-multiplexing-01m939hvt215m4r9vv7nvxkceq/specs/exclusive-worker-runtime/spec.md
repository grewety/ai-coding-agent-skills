## MODIFIED Requirements

### Requirement: Refuse non-Linux bounded worker execution

The Linux-backed bounded worker supervisor and its direct foreground implementer entry point SHALL reject unsupported hosts before process launch or worker state creation. The refusal SHALL identify the unavailable supervision or unsupported host. The separately selected Windows Core route SHALL use its own qualified supervision. Existing direct-process behavior on Linux and macOS SHALL be preserved.

#### Scenario: Valid execution inputs on an unsupported platform
- **WHEN** deterministic tests present otherwise valid inputs to the Linux-backed entry points on simulated `darwin` and `win32`
- **THEN** each rejects with its platform refusal diagnostic
- **AND** no worker process, evidence directory, claim, registry entry, or role slot is created.

#### Scenario: Linux lifecycle verification remains enabled
- **WHEN** the suite runs on Linux
- **THEN** it exercises existing process, resource and original-attempt settlement checks with their original assertions
- **AND** tests requiring Linux process metadata or the Linux supervisor are skipped with an explicit reason on unsupported hosts.

## ADDED Requirements

### Requirement: Explicit native Windows Herdr Core implementer

The runtime SHALL admit Core only when a sealed exclusive implementer assignment explicitly selects native Windows PowerShell and a live host-qualified tuple pinning the exact Core executable and version (`hc.exe` 0.1.23 or later) and worker client. It SHALL preserve checkout custody, Driver-only writes and exclusive claims.

#### Scenario: Unsupported or unqualified route
- **WHEN** selection is absent, the exact pinned Core version and worker tuple lack live host qualification, identity is missing or inconsistent, or the host is unsupported
- **THEN** no Windows Core worker receives the request
- **AND** environment hints and Supervisor transport qualification convey no implementer authority.

#### Scenario: Qualified launch keeps prompt private
- **WHEN** a qualified assignment is launched and identity is verified
- **THEN** a single worker receives the request through stdin or an owner-private request file, with no prompt bytes in argv and with `prohibitMultiplexers: true`
- **AND** fresh readbacks bind `coreId`, `coreVersion`, `address`, `created_ms`, `pid`, `dev:ino`, Core session, Herdr workspace, canonical Git worktree and terminal identity to the original attempt
- **AND** Windows canonicalization handles verified short path aliases while refusing symlink and untrusted ownership or ACL paths.

#### Scenario: Stale or incomplete original-attempt readback
- **WHEN** terminal or Core identity changes or native exit and process-tree quiescence cannot be verified
- **THEN** the runtime preserves the active claim and role reservation and refuses output acceptance and replacement launch
- **AND** it performs no cleanup on a terminal whose ownership cannot be verified.

#### Scenario: Bounded authorized native pilot
- **WHEN** the authorized pilot runs against the pinned native Core and client in a disposable owned session
- **THEN** retained evidence ties request delivery, native exit, quiescence and ownership-bound cleanup to the same original attempt
- **AND** cleanup leaves the shared server and unrelated sessions running.

### Requirement: Windows Core package parity

The distributed orchestration and delivery packages SHALL keep shared scripts byte-identical and each package SHALL contain at most 50 files.

#### Scenario: Packaging verification
- **WHEN** package inventory and parity gates inspect the exact candidate
- **THEN** orchestration adds zero files over its 50-file baseline and both packages meet the ceiling and shared-script parity.
