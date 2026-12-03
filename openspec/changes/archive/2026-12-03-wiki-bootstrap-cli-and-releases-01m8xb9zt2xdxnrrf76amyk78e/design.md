---
metadata_version: 1
artifact: design
change: wiki-bootstrap-cli-and-releases-01m8xb9zt2xdxnrrf76amyk78e
---

## Context

The skill already owns preview planning, exclusive creation, bootstrap baselines and private vault settings. Its canonical runtime checks the preview ID before confirmed initialization. The distribution build already drives that scaffold to produce a starter ZIP. The new entry points should keep those behaviors and present the same inputs to the same runtime.

## Decisions

### Verified hosted bootstrap

Use the project Pages URL by default and the matching GitHub Release assets for a validated `vX.Y.Z` pin. The base URL override supports controlled mirrors and offline fixtures. Fetch the ZIP and its matching checksum inventory into temporary storage outside the target. Require exactly one valid SHA-256 entry for the exact ZIP asset and compare its digest before extraction or execution. Constrain ZIP extraction to a private scratch directory and refuse unsafe paths, links or ambiguous entries. The checksum binds a ZIP to the selected source's inventory. The download-and-inspect route also lets readers inspect the script before running it.

Check Node 22+ and Git, validate supported flags and environment values, and reject incomplete first-project arguments before mutation. Show canonical `init --dry-run` output and the proposed hooks and first-project actions. Before any vault write require interactive confirmation or explicit `--yes` / `-Yes` / `DELIVERY_WIKI_YES=1`. Dry runs never initialize Git, set hooks, register a project, write a private pointer or create the vault directory. Where a new Git root is needed, preview that step and keep its write behind the same confirmation, then obtain the canonical init preview ID required for the selected state. If the confirmed target or plan changes incompatibly, stop for a fresh preview. Accept explicit flags ahead of environment defaults, and fail with actionable instructions if input cannot be obtained. Piped scripts must use a supported interactive input channel for confirmation, or require prefilled values and an explicit affirmative option. Document download-and-run parameters for PowerShell.

Register a first project only when its key, repository and checkout root are provided together, with an optional provider host. Use canonical `project-add` preview and confirmation for its vault changes. Target-repository onboarding and reciprocal pointer writes require their own authorization. Set `.githooks` only via local Git config in the verified vault root when enabled. Refuse an incompatible existing hook setting and preserve it with `--no-hooks` / `-NoHooks`. Report each completed or failed stage so an interruption does not imply full success. Repeated runs retain the canonical collision and preview checks.

### Shared npm runtime

Build the ESM npm payload deterministically from the canonical skill using an explicit package input inventory. Keep skill-relative runtime and template paths intact so bundled and standalone `wiki.mjs` compute the same baseline revision for identical inputs. The package exposes `delivery-wiki` at `./bin/delivery-wiki.mjs` with `engines.node` set to `>=22`. Its init wrapper uses the same preview/confirmation semantics and translates first-project flags to canonical options. Delegate `project-add`, `upgrade`, `doctor`, `reconcile` and `view` to the canonical runtime. The npm route uses its bundled bytes without downloading the hosted starter. Hosted installers use the verified starter and do not install the npm package. Compare fresh vault bytes under equivalent inputs and a controlled clock so provenance timestamps remain meaningful on real runs.

### Release assembly

Build the static distribution first, then render stable Markdown from the requested tag, its categorized changelog entry, canonical skill and Claude bundle metadata, and exact asset checksums. Include pinned shell, PowerShell, npm and manual ZIP quick starts, compatibility and upgrade guidance, and verification instructions. Align `vX.Y.Z` with the npm package version `X.Y.Z` and fail closed on missing release data or contradictory asset/version metadata. Keep output ordering deterministic and omit machine-local paths and build timestamps. Attach both installers, the starter, skill and plugin ZIPs, and `SHA256SUMS.txt` with matching names to the versioned release. Preserve current Pages URLs and the existing discovery and Claude upload packages.

The workflow handles only numeric `vX.Y.Z` tags, runs tests and the build before enabling publication, and separates verification, GitHub Release writes and optional npm publishing. Use immutable action pins and checkout without persisted credentials. In the CI and Pages workflows, the Pages deploy job retains its `pages: write` and `id-token: write` grants. In the version-tag workflow, verification uses `contents: read` and the GitHub Release writer receives `contents: write`. Neither job receives `id-token: write`.

A single explicit publish-mode setting selects at most one npm job. The OIDC Trusted Publishing job receives `id-token: write` and runs without `NPM_TOKEN`. The token-only job receives `contents: read`, uses a scoped `NPM_TOKEN`, and receives no ID-token grant. With no valid mode selected, both jobs skip, including in an unconfigured fork. Document how to check live availability. Local tests use synthetic metadata, isolated vaults and local asset transport. They exercise the tarball and check permissions across CI, Pages, and release workflows, including both npm modes and the unconfigured case, without publishing.

### Documentation ownership

Use the root README for the three bootstrap entry points, download-and-inspect, and next-step links. Use `docs/getting-started.md` for staged onboarding and `docs/delivery-operations.md` for operations authority and coordination. Keep flags, confirmation, upgrade, baseline establishment and offline verification in the packaged `references/bootstrap-and-migration.md`, indexed by `SKILL.md`. Update owning contributor contracts and affected installation guides, pins, and tests alongside the wiki skill and bundle version bumps. Record the separate wiki README, getting-started concept and runbook reconciliation for post-ship closeout.

## Verification

Exercise matching assets, missing or mismatched checksums, dry run and declined confirmation, first-project and hook behavior, unsafe or existing targets, and CLI parity in offline fixtures. Check PowerShell syntax and behavior where the runtime is present and retain any platform coverage limits. Check npm pack inventory and fixture invocations, repeat the release renderer with identical inputs, and verify exact workflow event and permission structure. Keep each promoted spec within 45,000 bytes. Live endpoint, npm and GitHub Release results require separate evidence.
