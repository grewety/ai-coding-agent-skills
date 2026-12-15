## MODIFIED Requirements

### Requirement: Preserve verification and least-privilege Pages publishing

Fast CI, native CI jobs, the Pages build, release verification and benchmark
runs SHALL use `npm ci --ignore-scripts`. CI and Pages SHALL use Node 22 and
default to `contents: read`. Node setup SHALL set `package-manager-cache: false`.
Each native job and Pages SHALL run `npm run build`. Each native OS and Pages
SHALL cover the full `npm test` inventory.
Within CI and Pages, only Pages deploy SHALL have `pages: write` and
`id-token: write` and SHALL require a successful Pages build.

#### Scenario: Install locked dependencies

- **WHEN** fast or native CI, Pages, release verification or either benchmark shell installs dependencies
- **THEN** each invocation uses `npm ci --ignore-scripts` and explicit test and build steps remain enabled

#### Scenario: Pull-request verification

- **WHEN** a pull request triggers the verification workflow
- **THEN** the selected path runs with read-only contents access and cannot deploy Pages

#### Scenario: Node setup disables package manager caching

- **WHEN** the offline workflow checks inspect an `actions/setup-node` step
- **THEN** the check requires an explicit `package-manager-cache: false` setting

#### Scenario: Pages deployment has scoped credentials

- **WHEN** workflow checks inspect effective permissions in CI and Pages alongside the version-tag release workflow
- **THEN** the Pages deploy job retains `pages: write` and `id-token: write`, and no CI job or other Pages job receives either grant
- **AND** the version-tag workflow applies its separate release and npm job permissions

#### Scenario: Pages archive retains the complete distribution

- **WHEN** the Pages build packages the checked `dist/` directory
- **THEN** the archive includes the `.well-known/` skill endpoint and the `downloads/` ZIPs, HTML, and checksum inventory

### Requirement: Gate versioned publication on passing local verification

The release workflow SHALL accept only numeric `vX.Y.Z` tags, verify release inputs and isolate publication permissions from default CI.

#### Scenario: Assemble a tagged release after gates pass
- **WHEN** an eligible tag starts the release workflow and `npm test`, `npm run build` and release assembly succeed
- **THEN** the GitHub Release writer receives `contents: write` for that job and attaches the exact verified ZIPs, installers and published checksum inventory with the rendered notes
- **AND** the release verification job runs with `contents: read`, and neither it nor the GitHub Release writer receives `id-token: write`
- **AND** ordinary CI and test fixtures use no publishing credentials or live network services, and branch or pull-request verification produces no release or npm publication

#### Scenario: Gate npm publication explicitly
- **WHEN** the tagged release includes a verified npm tarball matching the tag
- **THEN** only the `oidc` setting of `DELIVERY_WIKI_NPM_MODE` enables npm publication through Trusted Publishing
- **AND** only that release job receives `id-token: write` alongside `contents: read` and publishes the verified tarball with lifecycle scripts disabled
- **AND** no workflow references `NPM_TOKEN` or `NODE_AUTH_TOKEN`

#### Scenario: Trusted Publishing is disabled

- **WHEN** the variable is unset
- **THEN** npm publication is skipped and the GitHub Release remains independently gated by verification
- **AND** local packaging and tests record only local evidence

#### Scenario: An operator selects the retired token mode

- **WHEN** verification succeeds with `DELIVERY_WIKI_NPM_MODE` set to `token`
- **THEN** the read-only `npm-token-retired` job prints migration instructions and exits 1 without secrets or npm publication
- **AND** the GitHub Release job depends only on verification
