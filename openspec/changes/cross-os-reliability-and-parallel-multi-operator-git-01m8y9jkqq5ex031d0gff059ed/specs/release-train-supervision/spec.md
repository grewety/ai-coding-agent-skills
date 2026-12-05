# Release-train supervision delta

## ADDED Requirements

### Requirement: Preserve atomic wave custody across operating systems
Wave claims and settlement SHALL preserve exclusive hard-link publication and support Linux, macOS and native Windows. POSIX directory durability SHALL remain in effect on Linux and macOS.

#### Scenario: Competing native Windows wave claims
- **WHEN** two Supervisors try to claim one successor wave on a supported Windows filesystem
- **THEN** exactly one claim succeeds and only the owner can settle it
- **AND** neither operation depends on opening a Windows directory for POSIX fsync

#### Scenario: POSIX durability failure
- **WHEN** a required directory sync fails on Linux or macOS
- **THEN** report the failure and preserve the original claim identity for reconciliation

### Requirement: Tolerate transient Windows checkpoint replacement failures
Driver handover publication SHALL retry transient EPERM, EBUSY and EACCES within a fixed bound on Windows while keeping visible checkpoints atomic.

#### Scenario: Temporarily busy checkpoint
- **WHEN** another process briefly denies replacement of the checkpoint
- **THEN** readers see the previous checkpoint or the complete new checkpoint
- **AND** a persistent failure is reported without a successful publication claim

### Requirement: Accept exact Driver planning evidence on native Windows
Supervisor handoff to a frozen plan SHALL use the normal guarded OpenSpec proposal path on native Windows with the same exact planning inventory and validation checks used on Linux and macOS.

#### Scenario: Native planning paths use Windows separators
- **WHEN** native status and apply instructions identify the exact validated planning files in the registered Windows worktree
- **THEN** the freeze assessment recognizes those files through the retained repository-relative inventory and can admit the ordinary plan-only freeze
- **AND** out-of-scope paths and changed hashes or modes remain blocked

### Requirement: Document concurrent runtime checkout isolation
Supervisor guidance SHALL describe linked worktrees under one clone for disjoint changes under one Supervisor and separate local clones, records roots, cache roots and scratch vaults for simultaneous runtimes or A/B testing the same revision.

#### Scenario: Two runtimes compare one revision
- **WHEN** operators run simultaneous runtimes against the same revision
- **THEN** the playbook assigns each runtime its own clone, records root, cache root and scratch vault
- **AND** retains distinct local custody with coordination through verified Git and GitHub observations
