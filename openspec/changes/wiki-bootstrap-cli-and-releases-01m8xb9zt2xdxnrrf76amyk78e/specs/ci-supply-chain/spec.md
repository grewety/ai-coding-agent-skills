## ADDED Requirements

### Requirement: Assemble deterministic versioned release inputs

The distribution build SHALL include both wiki installers in the static site and checksum inventories, and the release renderer SHALL derive the notes from verified tag, canonical repository metadata and built asset checksums.

#### Scenario: Render a complete repeatable release
- **WHEN** the renderer receives a matching numeric version tag, changelog, canonical package inventory and verified distribution output
- **THEN** identical inputs produce byte-identical Markdown with categorized changes, full skill and Claude bundle version inventory with package counts, tag-pinned shell and PowerShell commands, version-pinned npm usage, manual ZIP download, upgrade and compatibility guidance, verification steps and the asset checksum table
- **AND** the outputs include `install.sh`, `install.ps1`, `delivery-wiki-starter.zip`, the existing skill and plugin ZIPs and `SHA256SUMS.txt`, preserving existing Pages discovery and upload artifacts

#### Scenario: Reject inconsistent release inputs
- **WHEN** the tag, npm package version, changelog or asset inventory is missing or inconsistent, or an asset digest differs
- **THEN** release preparation fails without producing publishable release notes or advancing publication

### Requirement: Gate versioned publication on passing local verification

The release workflow SHALL accept only numeric `vX.Y.Z` tags, verify release inputs and isolate publication permissions from default CI.

#### Scenario: Assemble a tagged release after gates pass
- **WHEN** an eligible tag starts the release workflow and `npm test`, `npm run build` and release assembly succeed
- **THEN** the GitHub Release writer receives `contents: write` for that job and attaches the exact verified ZIPs, installers and published checksum inventory with the rendered notes
- **AND** the release verification job runs with `contents: read`, and neither it nor the GitHub Release writer receives `id-token: write`
- **AND** ordinary CI and test fixtures use no publishing credentials or live network services, and branch or pull-request verification produces no release or npm publication

#### Scenario: Gate npm publication explicitly
- **WHEN** the tagged release includes a verified npm tarball matching the tag
- **THEN** a single explicit mode selects at most one of two mutually exclusive npm publishing jobs with package-scoped authority
- **AND** within the version-tag workflow the OIDC Trusted Publishing job alone receives `id-token: write` and runs without `NPM_TOKEN`, while the token-only job receives `contents: read`, uses a scoped `NPM_TOKEN` and receives no ID-token grant
- **AND** both jobs skip cleanly in unconfigured forks, while local packaging and tests record only local evidence

## MODIFIED Requirements

### Requirement: Preserve verification and least-privilege Pages publishing

The CI and Pages workflows SHALL retain workflow-level `contents: read` and run `npm ci`, `npm test`, and `npm run build` on Node 22. Within these two workflows, only the Pages deploy job SHALL have `pages: write` and `id-token: write`. Pages SHALL deploy only from the Pages publishing workflow after a successful build.

#### Scenario: Pull-request verification

- **WHEN** a pull request triggers the verification workflow
- **THEN** the `verify` job runs the existing Node 22 checks with read-only contents access and cannot deploy Pages

#### Scenario: Pages deployment has scoped credentials

- **WHEN** workflow checks inspect effective permissions in CI and Pages alongside the version-tag release workflow
- **THEN** the Pages deploy job retains `pages: write` and `id-token: write`, and no CI job or other Pages job receives either grant
- **AND** the version-tag workflow applies its separate release and npm job permissions

#### Scenario: Pages archive retains the complete distribution

- **WHEN** the Pages build packages the checked `dist/` directory
- **THEN** the archive includes the `.well-known/` skill endpoint and the `downloads/` ZIPs, HTML, and checksum inventory
