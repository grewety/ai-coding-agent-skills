# Spec Delta

## Purpose

Let operators rehearse setup offline and identify the separate decisions required before unattended patrol.

## ADDED Requirements

### Requirement: Preview private runner inputs offline

The pipeline CLI SHALL offer a scaffold preview with identical default and explicit `--dry-run` behavior. It SHALL render a complete pipeline accepted by `compilePipeline()`, a schema-valid expired grant template with explicit replacement instructions, and a reference host binding that cannot authorize work. Preview SHALL NOT load operator code, write files, approve, enroll, install services or contact external systems.

#### Scenario: Preview before provisioning

- **WHEN** an operator requests a scaffold with no existing runner files
- **THEN** both preview forms return identical starter content and the same SHA-256 preview digest without creating roots or changing existing state
- **AND** the grant passes structural validation but fails the live time check

#### Scenario: Prevent implicit activation

- **WHEN** a caller combines `--dry-run` with `--apply` or supplies unrelated approval or mutation flags
- **THEN** the CLI rejects the invocation before any side effect

#### Scenario: Review pins on each platform

- **WHEN** preview runs on native Windows, Linux, WSL2 or macOS
- **THEN** it prints platform-appropriate commands to validate and digest the completed grant, review and hash final host bytes and enroll the project with both independent pins and the selected configuration root
- **AND** it keeps pipeline approval separate and leaves enrollment to the operator

### Requirement: Create only reviewed private starter files

Only explicit `scaffold --apply <PREVIEW_SHA256>` SHALL permit scaffold writes. The CLI SHALL recompute the digest over the operation, destination, platform, filenames and exact starter bytes and verify custody before creation. Scaffold SHALL never execute operator code, issue live grants, approve digests, enroll a registry, dispatch work, authorize spend or merge, or install timers.

#### Scenario: Apply a matching preview

- **WHEN** an operator supplies the matching digest for a verified owner-private records root outside Git with all targets absent
- **THEN** the CLI exclusively creates only `pipeline.json`, an expired `grant.json` template with explicit placeholders and an inert `runner-host.mjs` matching the preview bytes
- **AND** files are owner-only with mode 0600 on POSIX or private NTFS ACLs on Windows

#### Scenario: Reject digest mismatch

- **WHEN** the apply digest is malformed or differs from the regenerated preview because the destination or content changed
- **THEN** the CLI fails without writing files or updating approvals

#### Scenario: Preserve existing files

- **WHEN** any target already exists, including a dangling link
- **THEN** the CLI rejects the entire set before creating any file and leaves existing entries unchanged

#### Scenario: Reject unsafe roots

- **WHEN** the records root is missing, shared, inside Git, linked through an ancestor or lacks verifiable private ownership
- **THEN** apply fails without creating directories or files

### Requirement: Preview user timers without installing them

Watchdog `--install-service` SHALL preserve existing template choices and print a macOS LaunchAgent for `~/Library/LaunchAgents/com.openspec-delivery.wave-train-watchdog.plist`. Each timer SHALL represent one registry patrol with absolute paths and platform-safe argument boundaries. Rendering SHALL NOT run a scheduler or a patrol.

#### Scenario: Load and unload the macOS agent

- **WHEN** the operator examines the launchd preview
- **THEN** the plist uses label `com.openspec-delivery.wave-train-watchdog`, integer StartInterval 60, RunAtLoad true and AbandonProcessGroup true
- **AND** XML-escaped ProgramArguments preserve each path including spaces and ampersands and pass `--registry`, the registry path, `--once` and `--json`
- **AND** instructions show separate user-domain `launchctl bootstrap` and `bootout` commands

#### Scenario: Protect work across timer ticks

- **WHEN** systemd user and Windows Task Scheduler previews are rendered
- **THEN** systemd specifies `KillMode=process` and Task Scheduler instructs the enrolled user to skip overlapping instances
- **AND** the templates retain the one-minute cadence and separate executable and argument boundaries

### Requirement: Guide operators through setup and recovery

The published runner guide SHALL be linked from the supervision guide, delivery operations guide and README. It SHALL distinguish read-only checks from digest-bound starter creation, enrollment, potentially mutating patrol, and separately authorized timer installation.

#### Scenario: Move from Windows to WSL2

- **WHEN** an operator follows the migration procedure
- **THEN** the guide requires clean closeout and push before fresh native ext4 clones, transfers only ignored `_meta/local.md`, and keeps old checkouts read-only until verified
- **AND** it prohibits copying Git metadata or dependencies and mixing WSL2 Node with mounted Windows vaults or private roots

#### Scenario: Verify before enabling unattended work

- **WHEN** a novice follows any supported platform path
- **THEN** the guide covers native checkout, private roots, reviewed starter inputs, pinned dry-run, status, preflight and timer-context doctor before enrollment
- **AND** it requires review of one authorized manual patrol before scheduling and explains pause, edit, rollback and evidence-based crash recovery
