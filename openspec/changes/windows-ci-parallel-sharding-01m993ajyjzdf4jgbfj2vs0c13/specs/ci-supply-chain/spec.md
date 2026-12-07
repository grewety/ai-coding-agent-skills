## MODIFIED Requirements

### Requirement: Preserve verification and least-privilege Pages publishing

CI and Pages SHALL retain workflow-level `contents: read`. Each native job
and the Pages build SHALL run `npm ci` and `npm run build` on Node 22. Each
native OS and the Pages build SHALL cover the full `npm test` inventory.
Fast CI SHALL use Node 22 for focused verification. Node setup SHALL set
`package-manager-cache: false`. Within CI and Pages, only Pages deploy SHALL
have `pages: write` and `id-token: write`. Deployment SHALL follow a
successful build in the Pages publishing workflow.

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
