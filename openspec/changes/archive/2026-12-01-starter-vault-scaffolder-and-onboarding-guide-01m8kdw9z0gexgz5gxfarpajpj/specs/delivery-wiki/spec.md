## ADDED Requirements

### Requirement: Package the vault lifecycle
The wiki skill SHALL ship a portable executable vault runtime and hook with previewable init, project-add and upgrade operations.

#### Scenario: Initialize a vault
- **WHEN** an operator initializes a clean selected vault
- **THEN** create the starter README, contributor instructions, index, hot and log views, glossary, voice guidance, private local settings, wiki project, runbooks, scripts and hook; configure Git hooks and pass strict wiki validation
- **AND** report Windows long-path configuration in doctor

#### Scenario: Register two projects
- **WHEN** an operator adds two distinct project slugs with repository identities and absolute repository roots
- **THEN** create each project index, train and brief lanes, register its train in hot, maintain private local bindings and run doctor and reconcile
- **AND** preview target-repository onboarding separately without silently modifying it

#### Scenario: Preview, conflict or repeat
- **WHEN** any lifecycle operation runs with `--dry-run`, encounters an existing file or is repeated
- **THEN** preview all intended changes without mutation in dry-run, preserve unrelated content and require explicit per-root confirmation before changing existing user instructions, project files or tracked files
- **AND** reject unsafe paths and conflicting identities and make a repeated matching operation idempotent

#### Scenario: Upgrade an existing vault
- **WHEN** an operator upgrades a vault
- **THEN** preview and refresh the installed runtime and adapter runbooks while preserving projects, decisions, logs and private local settings

#### Scenario: Optional tools unavailable
- **WHEN** GitHub CLI or an optional reviewer CLI is unavailable during bootstrap
- **THEN** finish safe offline local scaffolding and report the unavailable optional steps through doctor and reconcile without claiming remote verification

### Requirement: Preserve private bindings across platforms
The runtime SHALL support Linux, macOS and Windows absolute local paths while keeping machine-local values out of tracked content.

#### Scenario: Local paths and hygiene
- **WHEN** registering or checking a project on a supported platform
- **THEN** accept valid native absolute paths including Windows drive and UNC paths, verify `_meta/local.md` is ignored and untracked before writing, and detect home, profile and AppData paths in tracked vault content
- **AND** reject ambiguous, unsafe or mismatched bindings without disclosing private values in tracked files

#### Scenario: Transient rename failure
- **WHEN** a vault mutation encounters transient EPERM or EBUSY rename failures
- **THEN** retry within a finite bound and report failure without claiming completion when the bound is exhausted

### Requirement: Distribute a matching starter vault
The distribution build SHALL generate `delivery-wiki-starter.zip` from the same canonical scaffolder used by the skill.

#### Scenario: Build and compare starter
- **WHEN** the distribution is built
- **THEN** the download inventory includes the starter ZIP and its clean extracted vault matches a clean scaffold with no private paths, credentials or profile state

### Requirement: Explain progressive onboarding
The starter and getting-started guide SHALL orient humans and agents to the product repository, cross-project wiki and private local records with separately authorized setup stages.

#### Scenario: Navigate and choose a stage
- **WHEN** a reader opens the starter README or getting-started guide
- **THEN** an introduction of fewer than 250 words, basic architecture, delivery and routing diagrams, relative Markdown links and three copyable prompts explain single-repository setup, optional multi-project wiki setup and optional reviewer qualification
- **AND** prompts require preview and confirmation for each affected root, distinguish intent-first routing and link deeper guidance instead of copying it

#### Scenario: Check navigation and authority
- **WHEN** strict wiki validation checks static starter documentation
- **THEN** it validates relative Markdown links and change-identity wikilinks, and the guide retains OpenSpec tasks as the sole mutable task authority
