---
metadata_version: 1
artifact: design
change: guided-cross-os-runner-setup-docs-and-launchd-01mb1b076kysw8yhdex5y7c95f
---
# Design

## Context

The pipeline configurator already edits and approves private configuration. Watchdog already renders timer examples and binds registry entries to project, vault, records, configuration root and reviewed pins. Its existing templates assume operators know how to supply those paths. The runner checks the host against the grant, so hashing the host before completing its binding produces a stale pin.

## Goals / Non-Goals

Support first setup and routine recovery without changing runtime authority, existing standalone digests, policy resolution, registry schema or lease semantics. Keep all examples synthetic. Exclude live installation, production credentials, new dependencies and changes to unrelated specs or gate scripts.

## Decisions

### Render before reading host state

Handle `wave-train-pipeline.mjs scaffold --records-root ROOT [--dry-run | --apply <PREVIEW_SHA256>]` before host loading. Reject duplicate, conflicting and unrelated options. Default and explicit dry-run return identical JSON with exact file contents, replacement fields, ordered commands and a preview digest. Neither form creates directories or imports operator code.

Use the existing string-valued apply convention. Hash a deterministic UTF-8 serialization of the scaffold operation, canonical absolute destination, platform, ordered filenames and exact rendered bytes. Display the digest separately from authority pins. On apply, regenerate and compare the preview locally. Refuse missing, malformed or stale digests before writing.

Require an existing owner-private records root outside Git. Verify ownership and permissions or NTFS ACLs, reject linked ancestors and reparse points, and fail closed on uncertain custody. Check all three targets for collisions before creation, including dangling links. Recheck root identity and use exclusive creation with 0600 permissions or equivalent private ACLs. If a race or I/O error interrupts creation, remove only files proven to belong to this invocation and report any unresolved residue. Never overwrite an existing entry or touch registry.json, approvals or timers.

Build a complete standalone pipeline using the existing stage order and mandatory checks. Run `compilePipeline()` before returning it. Use recognizable valid placeholder identifiers, fixed expired timestamps, one wave and disabled auto-promotion for the `grant.json` example. Run `validatedGrant()` and keep annotations outside the closed schema. Supply a `runner-host.mjs` example with the required binding shape and fail-closed callbacks. Explain which values and qualified custody hooks must be supplied before use.

Select PowerShell on Windows and POSIX shell on Linux, WSL2 and macOS. Quote literal values for the target shell and reject unsafe control characters. Print runnable commands using the installed package and explicitly named absolute roots. Review completed grant values, compute `grantDigest(validatedGrant(...))`, bind that digest and reviewed pipeline identities in the host, then hash final host bytes with SHA-256. Require independent operator comparison before passing pins to enrollment. Preserve separate global policy approval and the canonical `--global-config-root` across checks and enrollment.

### Render one patrol per wake

Extend `templates()` in `wave-train-watchdog.mjs` using one argument vector for Node, watchdog, registry and single-pass flags. Preserve no-argument preview and clearly mark unresolved absolute path substitutions. Use native escaping per target, including systemd specifiers, cron percent signs and Windows argument quoting. Keep the executable separate in Task Scheduler. Encode launchd values as individual escaped XML strings without embedded shell quotes. Include the plist location, label, interval and booleans from the delta and show bootstrap and bootout in the logged-in user's GUI domain. Never execute these commands. Explain why KillMode and AbandonProcessGroup allow detached children to survive and why patrol must still verify ownership.

### Publish a six-step walkthrough

1. Start with native Windows drive paths or native Linux/macOS paths. On WSL2 use ext4 under `~/src` and Linux tools throughout. After authorized closeout, clean status and confirmed push, freshly clone each checkout, restore only ignored `_meta/local.md`, reinstall dependencies and verify revisions and wiki health. Keep old copies read-only. Never rsync `.git` or `node_modules` or use `/mnt/c` vaults or private roots.
2. Create and verify separate RECORDS_ROOT, STATE_ROOT and CONFIG_ROOT outside Git. Show POSIX 0700 directories and 0600 files, user-private NTFS ACL verification, native configuration defaults and rejection of linked or shared paths.
3. Preview and review all three files. Apply the exact preview digest to create inert files, then replace placeholders and pin completed inputs in dependency order. Keep credentials outside examples and Git. Explain standalone versus policy-backed approval.
4. Run runner `dry-run` and `status`, `wave-train.mjs --preflight` and wiki `doctor` under the timer account with matching environment, tools and roots. Stop on any mismatch.
5. Explicitly enroll in STATE_ROOT/registry.json. Inspect one separately authorized `--once --json` result before installing any timer. Show systemd user units and optional `loginctl enable-linger`, a Windows Task Scheduler wake for a stopped WSL2 distro, native Windows overlap settings and macOS LaunchAgent load and removal. Avoid duplicate patrol schedules.
6. Inspect status and receipts, create `wave-train.pause`, wait for idle custody, preview edits or rollback, revalidate and separately renew affected approvals and pins. On hangs or crashes check lease, progress deadline and process identity. Require verified tree exit before replacement. Hold on ambiguity and preserve evidence. Document disabling the timer and unenrolling before retiring a setup.

### Publish and verify the guide

Register `wave-train-runner-setup` in the guides list in `scripts/build-docs-site.mjs`. Update `tests/docs-site.mjs` from 21 to 22 pages and assert the new route. Link the guide from `docs-lab/README.md` and `docs-lab/message-map.md` alongside the three entry points. Update `skills/delivery-operations/release-train-supervisor/references/wave-train.md` to cover scaffold preview, digest-bound creation, separate approvals and enrollment, and launchd among the print-only `--install-service` choices.

## Risks / Trade-offs

- Platform quoting can change argv silently. Test paths with spaces, quotes and XML metacharacters using isolated fixtures and assert parsed argument boundaries. Avoid claims of native scheduler verification from rendering tests.
- Import `tests/wave-train-watchdog.mjs` from the calibrated `tests/documentation.test.mjs` suite. Run `node --test tests/documentation.test.mjs` and `npm run build` without changing shard weights or shard tests. Cover read-only previews, schema validation, inert grants, successful exclusive creation, digest drift, collisions, unsafe roots, no host execution, legacy templates, links and command order.
- Keep helpers inside the two scripts and the skill at 50 files or fewer. Measure UTF-8 bytes before acceptance. Keep `wave-train-watchdog.mjs` and the synced `openspec/specs/release-train-pipeline/spec.md` each strictly below 38,250 bytes, `wave-train-pipeline.mjs` below 46,000 bytes and `README.md` below 15,200 bytes. Measure the projected merged spec in isolation before authorized sync and recheck the synced file.
- Synchronize Supervisor 1.31.22 to 1.31.23 and delivery-operations 1.56.2 to 1.56.3 across canonical metadata, marketplace, affected companion guides, ownership indexes, changelog and packaging assertions. Keep optional bundle isolation and verify the site build. Sync only the release-train-pipeline delta during authorized integration.
