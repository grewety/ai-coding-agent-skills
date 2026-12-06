## ADDED Requirements

### Requirement: Route eligible pull requests to focused verification

The workflow SHALL select fast verification only for a successfully classified, nonempty pull-request diff confined to `README.md`, `AGENTS.md`, `.github/AGENTS.md`, `openspec/` descendants or `docs/` descendants, matched case-sensitively. It SHALL classify the complete NUL-delimited diff from the verified event commits' merge base to their head. Main pushes SHALL select native verification.

#### Scenario: An archive-only pull request qualifies

- **WHEN** a pull request moves OpenSpec records, including a nested `.openspec.yaml`, within `openspec/` and changes only allowlisted paths
- **THEN** the classifier outputs `true` and only the Ubuntu fast verification job runs

#### Scenario: A path leaves the allowlist

- **WHEN** the PR adds, modifies or deletes any disallowed path, or moves a file between an allowlisted and a disallowed path in either direction
- **THEN** the classifier outputs `false` and the full native matrix runs

#### Scenario: A comparison cannot establish eligibility

- **WHEN** the PR diff is empty, the classifier cannot verify the event commits or checkout, or it receives malformed paths or incomplete diff output
- **THEN** a recoverable error produces `false` and selects native verification
- **AND** an unsuccessful classifier job or missing output cannot make the aggregate check succeed

#### Scenario: A superseded pull-request run is cancelled during classification

- **WHEN** a pull-request run is cancelled before verification starts and its classifier is cancelled
- **THEN** the cancelled run starts neither fast nor native verification

#### Scenario: A path contains special characters

- **WHEN** a changed Git path includes a newline, whitespace or non-ASCII bytes
- **THEN** classification treats it as one path and checks its exact location

#### Scenario: A main push changes documentation only

- **WHEN** a push to `main` changes only allowlisted paths
- **THEN** the full native matrix runs and the fast job is skipped

#### Scenario: Fast verification executes the local checks

- **WHEN** an eligible pull request reaches fast verification
- **THEN** Ubuntu installs locked repository dependencies, runs OpenSpec 2.3.0 strict validation for all changes and specs, checks repository metadata with issue links required, runs the offline OpenSpec metadata, OpenSpec references, documentation and CI supply-chain suites, and builds the distribution

## MODIFIED Requirements

### Requirement: Preserve verification and least-privilege Pages publishing

CI and Pages SHALL retain workflow-level `contents: read`. All native CI runners and the Pages build SHALL run `npm ci`, the full `npm test` inventory and `npm run build` on Node 22. Fast CI SHALL use Node 22 for focused verification. Each `actions/setup-node` step SHALL set `package-manager-cache: false`. Only Pages deploy SHALL have `pages: write` and `id-token: write` within CI and Pages. Pages SHALL deploy only from the Pages publishing workflow after a successful build.

#### Scenario: Pull-request verification

- **WHEN** a pull request triggers the verification workflow
- **THEN** the selected path runs with read-only contents access and cannot deploy Pages

#### Scenario: Node setup disables package manager caching

- **WHEN** the offline workflow checks inspect an `actions/setup-node` step
- **THEN** the check requires an explicit `package-manager-cache: false`

#### Scenario: Pages deployment has scoped credentials

- **WHEN** workflow checks inspect effective permissions in CI and Pages alongside the version-tag release workflow
- **THEN** the Pages deploy job retains `pages: write` and `id-token: write`, and no CI job or other Pages job receives either grant
- **AND** the version-tag workflow applies its separate release and npm job permissions

#### Scenario: Pages archive retains the complete distribution

- **WHEN** the Pages build packages the checked `dist/` directory
- **THEN** the archive includes the `.well-known/` skill endpoint and the `downloads/` ZIPs, HTML, and checksum inventory

### Requirement: Preserve the required aggregate verification check

The verification workflow SHALL preserve the `verify` job ID and check name, depend on classification and both validation paths, and evaluate their results even when a dependency fails or is skipped. It SHALL pass only when classification succeeds and the selected job succeeds while the other job is skipped. A classification output other than the exact string `true` or `false` SHALL fail the check.

#### Scenario: Verification evaluates all runner results

- **WHEN** a verification workflow selects native verification
- **THEN** the Ubuntu, macOS and Windows runners each install dependencies, run the full test suite and build with Node 22 under read-only contents permissions
- **AND** the aggregate check evaluates the matrix result even if the matrix fails or is skipped

#### Scenario: Exactly one selected path succeeds

- **WHEN** classification succeeds with `true` and fast verification succeeds while native verification is skipped, or classification succeeds with `false` and native verification succeeds while fast verification is skipped
- **THEN** the required aggregate check succeeds

#### Scenario: Results are incomplete or inconsistent

- **WHEN** classification fails, is skipped or is cancelled, its output is missing or invalid, the selected job fails, is cancelled or is skipped, or the inactive job reports any result other than skipped
- **THEN** the required aggregate check fails
