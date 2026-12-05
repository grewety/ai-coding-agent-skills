---
metadata_version: 1
artifact: spec
capability: ci-supply-chain
---
# ci-supply-chain Specification

## Purpose

Keep skill verification and Pages publishing reproducible and limit the credentials available to build steps. The repository's workflow checks make these controls verifiable offline.

## Requirements

### Requirement: Immutable action references

Every workflow file under `.github/workflows/` with a `.yml` or `.yaml` extension SHALL pin each third-party action or reusable workflow reference to a verified, full 40-character lowercase hexadecimal commit SHA and retain its major-version comment. Local references remain supported.

#### Scenario: All workflow files are checked

- **WHEN** the workflow checks in `npm test` inspect the workflow directory
- **THEN** every `.yml` and `.yaml` workflow is checked, including newly added files and the Pages workflow
- **AND** every external step or reusable workflow reference passes the full-SHA policy

#### Scenario: Both committed workflows use pinned actions

- **WHEN** the workflow checks in `npm test` inspect the committed workflow YAML
- **THEN** every third-party action passes the full-SHA policy

#### Scenario: A mutable or malformed reference is proposed

- **WHEN** a representative workflow fixture uses a tag, branch, abbreviated hash, or malformed full hash for an external reference
- **THEN** the same workflow check used on the committed workflows rejects that reference

#### Scenario: Local references remain usable

- **WHEN** a workflow uses a local action or reusable workflow reference
- **THEN** the external SHA requirement does not reject that local reference

### Requirement: Checkout does not persist credentials

Every `actions/checkout` step in either workflow SHALL explicitly configure `persist-credentials: false`.

#### Scenario: A checkout step opts out

- **WHEN** the workflow checks inspect a checkout step with that explicit setting
- **THEN** the credential-persistence check passes

#### Scenario: A checkout step can persist credentials

- **WHEN** a representative fixture omits the setting or sets it to true
- **THEN** the same credential-persistence check used on the committed workflows rejects the step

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

### Requirement: Avoid duplicate and superseded verification runs

The `Verify skills` workflow SHALL verify pushes to `main` and unfiltered `pull_request` events. Workflow-level concurrency SHALL cancel superseded runs for the same pull request and preserve separate groups for pushes to `main`.

#### Scenario: An open pull request receives a new commit

- **WHEN** a commit is pushed to a topic branch with an open pull request
- **THEN** the push event does not launch a second verification workflow
- **AND** the pull request event launches verification and supersedes any stale run for that same pull request
- **AND** verification for other pull requests is unaffected

#### Scenario: Main receives consecutive pushes

- **WHEN** multiple pushes reach `main` while a prior verification is pending or running
- **THEN** each push starts its own verification run without cancelling another main verification run

### Requirement: Preserve the required aggregate verification check

The verification workflow SHALL preserve the `verify` job ID and check name. The aggregate job SHALL evaluate the three-runner matrix result and succeed only when the matrix succeeds.

#### Scenario: Verification evaluates all runner results

- **WHEN** a verification workflow runs
- **THEN** the Ubuntu runner runs the full test suite and the macOS and Windows runners run the portable suite
- **AND** all three runners install dependencies and build with Node 22 under read-only contents permissions
- **AND** the aggregate check evaluates the matrix result even if the matrix fails or is skipped

### Requirement: Resolve trusted Hermes scanner imports from the selected checkout

The release scan SHALL resolve the scanner and its sibling `tools.*` imports from the trusted checkout selected by `HERMES_SOURCE` or `--hermes-source`. Import resolution SHALL exclude ambient and previously cached `tools` modules from other locations. Scanner loading and scan validation SHALL remain fail-closed.

#### Scenario: The scanner imports a sibling package module

- **WHEN** a scanner in the selected checkout imports `tools.skills_guard_credentials` and `PYTHONPATH` is unset or empty
- **THEN** the local CLI resolves the sibling from that checkout and returns the ordinary successful scan report for a safe fixture

#### Scenario: Another tools package is available

- **WHEN** a caller with a conflicting ambient or cached `tools` module loads scanners from two trusted checkouts in succession
- **THEN** each scanner uses its selected checkout's helper
- **AND** the caller's prior import state is restored after the operation

#### Scenario: The scanner or inventory is invalid

- **WHEN** the selected scanner or a required selected dependency is missing or fails to load, or the endpoint fails package validation or the community scan
- **THEN** the command reports failure and exits nonzero
