---
metadata_version: 1
artifact: design
change: git-maintenance-flake-and-cli-dist-sync-01mas32sc5bqtd1nebb90476z0
---

## Context

The failure occurs when a walker encounters a disappearing Git maintenance lock. Retrying reads or skipping Git metadata would hide the race and could weaken fixture assertions. The CLI loads dist/wiki-delivery-sync/scripts/bootstrap.mjs for operational commands. A version match alone cannot detect an old script. Archive validation checks every unignored path against openspec/.

## Decisions

### Initialize disposable repositories before use

For eligible disposable repositories, after each successful `git init` or `git clone`, use one helper to set `git config --local maintenance.auto false` and `git config --local gc.auto 0` before further fixture operations. Cover working and bare repositories, including explicit mirrors and no-checkout clones. Clones do not inherit source-local configuration. Pass the resolved destination explicitly, resolving relative targets from the fixture cwd. Clear inherited Git directory overrides and verify the expected worktree root or bare Git directory before writing. Never fall back to a parent repository or the source. Stop on creation, configuration or readback failure.

Cover both run and gitIn in the delivery fixture, including store and vault creation. Route independent fixture constructors through the same local setup. Avoid process-wide Git interception, global config edits and changes to shard environments. Preserve intentional Git environment tests and existing template isolation. Cover clone destinations in the delivery operations briefs and Supervisor suites, wiki issue intake, implementer claims and low-touch delivery. Read back both settings with --local for working and bare init and clone cases. Compare configuration bytes before and after for the source, a control repository and an isolated home with conflicting defaults. Run the shard isolation suite.

### Preserve simple Git configurations

The `simpleConfig` allowlist accepts minimal sections such as `[core]` and `[user]`. Adding `[maintenance]` or `[gc]` forces fallback before the snapshot tests can exercise their intended path. Leave the production allowlist, `tests/openspec-integration.test.mjs` and `tests/review-direct-fixture.mjs` unchanged. The planning and review suites must still exercise successful `inspectImmutableStore` and `reviewGitRoots().simple` checks before mutating configuration or topology.

In `tests/git-environment.test.mjs`, request a minimal configuration for qualification, snapshot and fallback probes, including native macOS Git. This keeps negative controls sensitive to the specific change being tested. Other disposable repositories, including the separate SHA-256 repository, keep local maintenance suppression.

### Preserve shard calibration

Nest assertions inside existing fixtureTest registrations in calibrated suites such as tests/delivery-operations-briefs.test.mjs or use an uncalibrated suite. Keep tests/fixture-durations.json and tests/fixture-shards.json unchanged.

### Build and pack the same payload

Extract read-only package validation from preparePackage in pack.mjs. Load the packer dynamically inside main and validate wiki-delivery-sync against @grewety/delivery-wiki before calling buildDistribution for npm run build. Invalid discovery, forbidden files, a version mismatch or unsafe package paths must fail before creating or replacing either root dist/ or packages/delivery-wiki-cli/dist/. After distribution success, refresh and verify the CLI tree through preparePackage. Prepack uses the same validation before writing. Preserve standalone buildDistribution and explicit --out isolation.

Update CONTRIBUTING.md and scripts/AGENTS.md to describe both outputs of npm run build, the validation order and the packer's responsibility for refreshing and verifying packages/delivery-wiki-cli/dist/.

Validate discovery, canonical path, version and safe regular directories before replacing only the generated skill subtree. Reject linked output ancestors and never follow a linked destination. Compare sorted relative paths and raw file bytes with the validated canonical inventory. Reject extras, omissions, unexpected links and byte mismatches before success. Keep prepack on the same path.

In isolated source copies, seed a changed bootstrap script, remove a reference and add an obsolete script. Demonstrate detection before refresh and exact equality after separate build and pack runs. Repeat with unchanged inputs and a same-version source edit. Check the packed file list and bytes independently. Test invalid inputs with both absent outputs and pre-existing sentinel files, checking that neither tree changes. Preserve the installer test where forbidden references/AGENTS.md makes discovery fail before synthetic dist exists. Never build into a shared fixture during parallel tests.

### Exercise archive validation with the repository ignore rule

Replace `node_modules/` with `node_modules`. Use the real .gitignore in a committed disposable primary fixture in place of its hard-coded /node_modules rule. Prepare valid dependencies, create the linked checkout with --link-node-modules and verify the link and target. Assert clean porcelain status before adding an allowed OpenSpec edit. Run archive-change.mjs with --skip-openspec-cli and --json against that checkout to exercise scopedChanges without invoking the upstream archiver. Confirm a separate unrelated file triggers the existing rejection. Keep directory coverage and native Windows link handling.

## Risks and rollback

The Supervisor reserved tests/wiki-bootstrap-installers.test.mjs as a shared companion with #1060. Only add maintenance suppression at disposable git init calls there. Preserve all version strings, including 1.39.3. The Supervisor handles the PROJECT.md rebase/union-merge procedure at finish. A version mismatch must fail the build until the sibling's canonical and manifest versions agree. Keep the two changes independently reviewable. Roll back by reverting the affected fixture, build or ignore-rule edits and regenerating disposable outputs. No persistent host or vault migration is required.
