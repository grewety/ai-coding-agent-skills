## ADDED Requirements

### Requirement: Transport qualified Driver prompts safely

The Supervisor SHALL preserve adapter, change, worktree and grant binding. It SHALL store oversized or multiline briefs privately and send one safely quoted pointer of at most 500 characters. Reuse SHALL require a verified settled terminal and linked worktree.

#### Scenario: Multiline brief with shell metacharacters
- **WHEN** a qualified Orca or Herdr request contains a multiline prompt with dollar signs or quote characters
- **THEN** the complete prompt is recoverable from a private file under the change's records root and exactly one bounded literal pointer is submitted, with unchanged retry identity

#### Scenario: Settled Orca terminal reuse
- **WHEN** the current registration, terminal and prior dispatch settlement agree with the authorized linked worktree
- **THEN** the reuse argument vector selects `--terminal` and an uncertain or mismatched registration stops reuse

#### Scenario: Orca launch in an existing linked worktree
- **WHEN** the Supervisor starts a fresh terminal or reuses a settled terminal in the bound existing linked worktree
- **THEN** the argument vector omits the worktree creation flags `--repo` and `--name`
- **AND** fresh launch selects `--agent` and settled-terminal reuse selects `--terminal`

#### Scenario: Reply and unsolicited send
- **WHEN** a Supervisor answers worker mail or initiates a separate message
- **THEN** a reply binds the original message and run, while a send binds the run, destination terminal, dispatch and subject; each uses its own qualified command and literal body

### Requirement: Guard Codex Driver startup

Every qualified argv-capable Codex Driver launch SHALL default to `check_for_update_on_startup=false` and preserve explicitly supplied supported overrides. Windows Codex launches SHALL reject private configuration or records attachments. Orca 1.4.251 has no native Codex argument passthrough. The Supervisor SHALL expose this boundary and use host Codex configuration or a separately qualified argv-capable launcher for startup settings.

#### Scenario: Private Windows directory attachment
- **WHEN** a Codex launch would attach an owner-private root or a path overlapping that root
- **THEN** admission fails before spawning the client or mutating custody

#### Scenario: Startup update default on all qualified hosts
- **WHEN** a Driver launches Codex through a qualified argv-capable adapter on Windows, macOS or Linux
- **THEN** the launch supplies `-c check_for_update_on_startup=false` by default
- **AND** an explicitly supplied supported override remains in effect

#### Scenario: Orca Codex launch without native argument passthrough
- **WHEN** a Driver launches Codex through qualified Orca 1.4.251
- **THEN** the launch remains available and omits native Codex startup arguments
- **AND** the Supervisor surfaces the capability boundary and identifies host Codex configuration or a qualified argv-capable launcher for startup settings

### Requirement: Preserve private Supervisor file custody

Dynamic Supervisor file I/O SHALL use verified descriptors, reject redirected and non-regular records and preserve private atomic publication and existing records across failure.

#### Scenario: File identity changes during a read or write
- **WHEN** a dynamic record path redirects or no longer identifies the verified opened file
- **THEN** the operation fails closed without consuming unverified data or replacing an existing record

### Requirement: Retire owned Driver assets in order

The Supervisor SHALL stop the owned worker, settle the identified terminal and remove only the proven owned, clean worktree through its selected runtime. Repeated calls SHALL reconcile already completed steps and retain uncertain or modified assets.

#### Scenario: Orca Windows teardown and retry
- **WHEN** eligible Orca assets are retired and a retry observes a previously completed step
- **THEN** worker settlement precedes terminal closure, terminal closure precedes Orca worktree removal, and readback verifies absence in both Orca and Git

#### Scenario: Herdr Core and Git-only teardown
- **WHEN** the explicitly selected host is Herdr Core or a verified non-Orca Git-only route
- **THEN** the helper retires the owned Core terminal through Core where applicable and verifies the owned worktree's removal through Git
- **AND** eligible residual scratch is moved to private quarantine, and dirty or unproved assets are retained

### Requirement: Bind closeout checks and author identity

The Supervisor SHALL support linked-worktree scanning and complete exact-head PR check settlement before relying on closeout evidence. Authorized squash argument construction SHALL include the configured Git author email only after verification for the authenticated GitHub account.

#### Scenario: Linked-worktree scanner rejects its checkout context
- **WHEN** `aikido_scan_paths` exits 2 with the established linked-worktree diagnostic
- **THEN** the helper invokes the qualified OpenGrep CLI against the same approved checkout and scan scope, retaining the actual backend and result
- **AND** other failures stay explicit and findings remain actionable

#### Scenario: Late security review and invalid author email
- **WHEN** the required exact-head `Aikido Security: Deep Review` check is missing or pending, the head changes, or the configured Git email lacks verification
- **THEN** the helper does not yield ready squash arguments
- **AND** an authorized exact-head closeout with passing checks and a verified configured email supplies `--author-email` as a separate argument pair

### Requirement: Surface companion scope drift before freeze

The Supervisor SHALL inspect the adopting project's `PROJECT.md` companion declarations and the repository's literal skill inventory assertions before admitting a skill-modifying plan freeze. The observed paths SHALL be checked against the declared plan scope and active parallel ownership.

#### Scenario: Version coupling discovered in an omitted file
- **WHEN** a test or documented source version requires a companion edit outside proposed scope
- **THEN** the helper reports the path, evidence and required disposition before freeze
- **AND** unresolved scope or parallel ownership conflicts block admission without changing the plan or adding authority
