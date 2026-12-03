## ADDED Requirements

### Requirement: Verify hosted wiki bootstrap assets

The static distribution and versioned releases SHALL provide POSIX shell and PowerShell installers that verify the canonical starter ZIP before extraction or execution.

#### Scenario: Install from Pages or a pinned release
- **WHEN** an operator selects the default source, a valid `vX.Y.Z` pin or an explicit base URL override on a supported platform
- **THEN** the installer checks for Node 22+ and Git and stages the selected `delivery-wiki-starter.zip` and checksum inventory outside the target
- **AND** it validates exactly one SHA-256 entry for that asset before extracting it in private scratch storage and delegates vault operations to its canonical runtime

#### Scenario: Reject invalid prerequisites or assets
- **WHEN** a prerequisite is unavailable, the selected checksum entry is missing, malformed or ambiguous, the ZIP digest differs, or the verified ZIP has unsafe entries
- **THEN** the installer fails with an actionable diagnostic, performs no target writes and executes no downloaded runtime
- **AND** a missing entry or mismatched digest prevents extraction entirely

#### Scenario: Preview and authorize a fresh vault
- **WHEN** either installer receives supported flags, environment values or interactive settings
- **THEN** it resolves the target, shows the canonical init dry run and previews any local Git initialization, hooks and first-project actions
- **AND** it writes only following explicit confirmation or an explicit affirmative option, with the canonical init preview binding
- **AND** dry run, declined confirmation and unavailable confirmation input without explicit affirmation leave the target untouched

#### Scenario: Configure hooks and register a first project
- **WHEN** an authorized bootstrap includes the project key, repository identity and checkout root, with an optional provider host
- **THEN** it previews and delegates vault-side project registration to the canonical runtime and leaves target-repository onboarding behind a separate authority boundary
- **AND** it configures `core.hooksPath` locally in the verified vault only when enabled and compatible with the existing setting
- **AND** an incomplete project tuple fails before vault writes and an explicit no-hooks option preserves local hook configuration

### Requirement: Provide a canonical npm bootstrap entry point

The project SHALL provide `@grewety/delivery-wiki` as a self-contained ESM package for Node 22+ with the `delivery-wiki` executable and the exact canonical skill scaffold and runtime.

#### Scenario: Run the CLI from a packed tarball
- **WHEN** an operator uses the npm entry point on Linux, macOS or Windows
- **THEN** the package supports `init`, `project-add`, `upgrade`, `doctor`, `reconcile`, `view`, `--version` and `--help`
- **AND** it delegates lifecycle operations to its bundled runtime without depending on Pages, shell installers or PowerShell, while the hosted routes remain independent of npm

#### Scenario: Match the hosted and native scaffolds
- **WHEN** operators preview or initialize equivalent fresh vaults through the hosted routes and the npm package
- **THEN** preview, confirmation, exclusive creation, unsafe path and collision refusal, and gitignored `_meta/local.md` separation follow canonical behavior
- **AND** equivalent accepted inputs and clock values produce byte-identical fresh vault files and baseline provenance across the hosted, npm and standalone routes

### Requirement: Give each wiki onboarding topic a canonical owner

The repository SHALL document the bootstrap routes and maintain a standalone portable workflow inside the wiki skill package.

#### Scenario: Choose a bootstrap route and continue onboarding
- **WHEN** a reader starts from the repository README
- **THEN** they can use the shell, PowerShell or npm quick start, choose download-and-inspect and find `project-add`, `doctor` and `reconcile`
- **AND** the getting-started guide owns staged onboarding, the operations guide owns coordination and authority boundaries, and the wiki skill's packaged runbook owns flags, preview and confirmation, upgrades, baseline establishment and offline verification
- **AND** package-relative guidance, checked launch examples and required companion pins remain usable with synchronized wiki skill and delivery-operations bundle versions
- **AND** the documentation labels locally verified behavior and live publication according to the available evidence
