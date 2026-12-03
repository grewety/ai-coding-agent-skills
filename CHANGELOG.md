# Changelog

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
