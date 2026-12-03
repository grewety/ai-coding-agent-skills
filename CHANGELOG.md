# Changelog

## v1.7.2

### Features

- None in this patch release.

### Fixes

- None in this patch release.

### Documentation

- Add a dedicated package README (`packages/delivery-wiki-cli/README.md`) and npm metadata (`homepage`, `keywords`) for `@grewety/delivery-wiki`.

### Operations and governance

- Verify `README.md` is bundled in the packed `@grewety/delivery-wiki` npm tarball.

## v1.7.1

### Features

- None in this patch release.

### Fixes

- Normalize `@grewety/delivery-wiki` `package.json` `bin` path (`bin/delivery-wiki.mjs`) and executable permissions so `npm publish` preserves the `delivery-wiki` binary shim with zero warnings.

### Documentation

- None in this patch release.

### Operations and governance

- Add an offline packaging guard asserting `packages/delivery-wiki-cli` publishes cleanly with zero `npm warn publish` warnings.

## v1.7.0

### Features

- Add preview-first delivery wiki bootstrap through POSIX shell, PowerShell and the npm CLI.
- Publish SHA-256 inventories and prepare versioned release bundles from the canonical wiki and skill sources.

### Fixes

- Use the same scaffold and baseline across all wiki bootstrap routes.

### Documentation

- Add a README quick start and consolidate flags and migration steps in the portable wiki runbook.

### Operations and governance

- Gate tagged releases on local verification and isolate OIDC and token-based npm publishing permissions.
- Protect version tags with a repository ruleset that blocks updates and deletion before live publication.
