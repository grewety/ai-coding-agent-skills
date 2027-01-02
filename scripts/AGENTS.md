# Skill distribution scripts

Run `npm run check:candidate -- --base origin/main --json` before review.
Use the [catalog](../.claude-plugin/marketplace.json) for versions and [limits](../scripts/limits.json) for budgets.
- Always add behavior tests before changing the public index or safety boundary.
- Ask first before installation, replacement or retirement. Follow [installer safeguards](../docs/package-installation.md#local-installer-implementation-safeguards).
- Never bypass scanner verdicts or change profiles in a build. Follow the [distribution build contract](../CONTRIBUTING.md#distribution-build-contract).

## Purpose

Generate and verify the static well-known skill endpoint and Claude upload packages from canonical categorized sources.

## Ownership

- For `npm run build`, `build-distribution.mjs` validates wiki CLI inputs before replacing either output. After site generation it calls `packages/delivery-wiki-cli/pack.mjs` to refresh `packages/delivery-wiki-cli/dist/wiki-delivery-sync/` and verify canonical file names and bytes, as in npm prepack. Explicit `--out` builds stay isolated.

- `check-candidate.mjs` owns the read-only candidate gate, CLI reporting, and scratch build and scanner orchestration. Candidate byte checks cover root `scripts/` and every skill `scripts/` directory, including non-MJS script files; static-scope and sink checks inspect complete MJS sources. `project-openspec-spec.mjs` applies deltas in memory.
- `instruction-headroom.mjs` measures physical lines, cumulative instruction bytes and compatibility siblings for candidate and review inventories.
- `check-candidate-contracts.mjs` owns static repository contracts, documentation test paths, uniform 150-file package inventory, 50,000/120,000-byte script headroom, the 900-line advisory, and individual and combined 45,000/100,000-byte active spec projections.
- `recursive-cleanup-check.mjs` inventories regular `.mjs` sources in `scripts/` and `tests/`, checks recursive removal retry options, and reports scan time against the configured headroom threshold. The candidate gate supplies source reads and includes timing warnings in `headroomAlerts`.
- `matrix-parity.mjs` checks native CI matrices against static test assertions and provides the tokenizer shared with the script sink and recursive cleanup analyzers. The candidate gate supplies repository reads and YAML parsing.
- `fixture-duration-parity.mjs` checks fixture registrations and calibrated worker totals in a bounded subprocess without running test bodies. `candidate-subprocess.mjs` owns candidate subprocess execution and export host-path probes.
- `script-static-scope.mjs` analyzes source text for undeclared identifiers. The candidate gate owns script discovery, reads, and path diagnostics. The analyzer performs no filesystem access.
- `build-well-known-skills.mjs` owns discovery, metadata validation, package inventory, and site generation.
- `test-shard.mjs` owns deterministic, duration-weighted partitioning for `npm run test:shard` using native weights from `shard-weights.json`. Use `--files` or repeated `--file` for discovered files in caller order. Both selection modes support `--list` and `--json`, reject invalid selections before execution, and emit `TEST_SHARD_TIMINGS_MS` from the fixture runner when executed. `tests/fixture-shards.json` holds split-fixture estimates.
- Keep the six tick suites on distinct Windows 12-way shards. Placement and candidate prediction share `activeCalibration`. Refresh `blacksmithActive` from complete PR file spans without changing recorded runs. Keep provisional entries separate from measurements and companions of 45 seconds or more off the Windows tick shards. Limit settlement companions to less than 15 seconds combined. Separate Protected Finish, Candidate Review and Goal-First. Only measured same-platform file spans can cap modeled worker peaks. Candidate alerts above 200,000 and 240,000 ms remain advisory. Collect Linux tick timings with separate `--file` executions to preserve ordinary CI batching.
- `validate-openspec-metadata.mjs` owns read-only validation of native OpenSpec Markdown identity frontmatter, including staged ADR manifests, archive/path consistency and optional proposal issue readiness. It also checks scenario bullets in current specs and active deltas. `tests/openspec-cli-compatibility.mjs` owns the opt-in pinned upstream validation/spec-update/archive probe in scratch; neither modifies a real vault or creates tickets.
- `archive-change.mjs` checks for local YAML dependencies before archiving and provides a bootstrap hint for unprepared linked worktrees. CLI help works without dependencies.
- `worktree-lifecycle.mjs` owns primary-bound creation and retirement and explicit four-stage hook invocation. `worktree-lifecycle-helpers.mjs` validates adapters, freezes hook configurations and evaluates tightening-only verdicts. Verify checkout identity and the bounded JSON config before running direct argv. The adopting project owns the hook commands and Driver turn boundaries.
- `verify-pages-parity.mjs` compares every built file with its corresponding Pages response using bounded retries; it performs no publication.
- `run-readonly-review.mjs` owns the repository worktree review pre-digest, delta prompts and exact-HEAD verdict validation. It runs live reviews through the packaged read-only sandbox, keeps output files outside source worktrees and shared Git metadata, and makes no writes to the target checkout.
- `readonly-review-verdict.mjs` owns pure verdict parsing, candidate JSON prefix detection, and reviewer transcript validation.
- `readonly-review-env.mjs` owns the default Claude OAuth refresh child, the host AgY launch settings, their environment allowlists and path containment, and Windows quoted PATH parsing for OAuth refresh.
- `build-distribution.mjs` owns the full build entry point, Claude marketplace validation, deterministic complete-package ZIPs, the scaffold-derived starter vault ZIP, plugin wrappers, and download HTML/checksum inventory. It enforces four explicit bundles: the OpenSpec companion set, optional orchestration, optional delivery operations, and optional intent-driven testing. Every canonical package belongs to exactly one bundle. Root owns the source marketplace manifest.
- `installers/` owns hosted entry points and their embedded ZIP verification and staging code. The canonical wiki skill owns scaffold creation and confirmation. `build-release-notes.mjs` owns deterministic tag notes and verifies the built asset inventories before rendering.
- `check-skill-security.py` owns the opt-in release scan against an explicitly selected trusted Hermes source checkout; it never installs packages or changes a profile.
- `install-local-skills.mjs` owns collision-safe installation and explicit, backed-up updates of validated packages into selected Hermes profiles and detected user-global native destinations. Its capability table owns routing and read-only duplicate discovery.
- `hermes-skill-provenance.mjs` owns Hermes HubLockFile v1 compatibility: public update identifiers, exact installed-content baselines, and atomic preservation of unrelated registration entries. `tests/local-update-integration.mjs` owns the opt-in real CLI/internet compatibility probe in scratch profiles.

## Local Contracts

- Export `buildWellKnownSkills({root, output})` for synthetic fixture tests; CLI defaults to repository root and `dist/`.
- Emit `.well-known/skills/index.json` with a `skills` array: each entry has `name`, `description`, and explicit relative `files` including SKILL.md.
- Copy only SKILL.md and regular files below assets/, examples/, references/, scripts/, and templates/. Reject symlinks and unsafe or hidden paths except the exact regular `openspec-spec-as-source/assets/.gherkin-lintrc`; never expose AGENTS.md or secrets.
- Validate YAML metadata, unique directory-matching names, descriptions, and versions before deleting or creating output. Output may not overlap skill source.
- Publish complete packages deterministically; rebuilds remove stale endpoint inventory. Keep the root landing page minimal and link the index.
- This is a static build, not a custom registry server. Installer scanning remains the consumer's responsibility.

## Work Guidance

Keep host AgY review preparation in `readonly-review-env.mjs`. Check inherited hooks before scratch writes and prove parity with wiki fixtures. Only the scratch settings define review grants.

Add behavior tests before changing the public index or safety boundary. Use explicit parser dependencies rather than treating regex as a YAML parser.

## Verification

Run `npm test` and `npm run build`. Release verification fetches all advertised files and ZIPs, verifies checksums, and runs Hermes in an isolated home. Claude validation/local installation uses a scratch HOME and CLAUDE_CONFIG_DIR; verify component inventories and extracted ZIPs without claiming Desktop GUI acceptance or workflow execution. After publication, test the actual Desktop marketplace/upload routes separately.
With Python compatible with the selected Hermes scanner, `HERMES_SOURCE=<trusted-checkout> npm run test:security` runs real-scanner negative controls and scans a fresh build. It reports scanner version/hash; no network or profile writes are required. Ordinary CI remains Hermes-independent.
For authorized local parity, pass `npm run test:security -- --baseline-endpoint BASELINE` with the built endpoint from the verified integrated parent. The same scanner checks both inventories and reports new findings and occurrences in a parity-mode report. Publication requires a strict-mode report from `npm run test:security` without parity arguments.
With an installed Hermes CLI and internet access, `npm run test:local-update` registers all packages in a scratch home and exercises the real public `git-commit-message` update and local-edit protection. Keep account HOME unchanged for runtime discovery, set only scratch HERMES_HOME, and remove inherited HERMES_PROFILE. The probe must not modify live profile skills or assert that unpublished packages already exist remotely.

## Child DOX Index

No child DOX documents. Parent: `../AGENTS.md`.
