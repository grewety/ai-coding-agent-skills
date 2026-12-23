# Changelog

## Unreleased

- Wiki delivery sync and CLI 1.33.2 in delivery-operations 1.41.2 remove the Windows `herdr` fallback to `herdr-core/hc.exe` in `session-rotation.mjs` so standalone `herdr` pane commands fail closed when `herdr.exe` is absent.

- OpenSpec 2.4.2 is now required. The compatibility probe checks both Explore references, and the Hermes raw URL recipe covers only the six single-file workflows. OpenSpec Delivery 1.29.3 and Next 0.11.5 ship in openspec-development 1.29.3. Release Train Supervisor 1.25.1 and wiki delivery sync 1.33.1 ship in delivery-operations 1.41.1 alongside wiki CLI 1.33.1.

- Release Train Supervisor 1.25.0 and wiki delivery sync and CLI 1.33.0 in delivery-operations 1.41.0 add portable dispatch requests for verified waves, compact agent runbooks and separate human guides. Managed runtime upgrades leave local instructions intact.

- Wiki delivery sync and CLI 1.32.3 in delivery-operations 1.40.4 preserve quotes, backslashes and issue numbers in generated Markdown headers. The vault checker now rejects malformed or comment-truncated frontmatter even on ordinary notes.

- Release Train Supervisor 1.24.1 in `delivery-operations` 1.40.3 documents operator-requested MiniMax Code second opinions using inline packets or a dedicated read-only profile. The existing review gates remain unchanged.

- `openspec-delivery` 1.29.2 in `openspec-development` 1.29.2 explains when verified Windsurf routes allow read-only readiness. Supervisor Claude OAuth review leaves token-mode runtime qualification unchanged.

- Autonomous Implementation Review 0.38.26 (autonomous-orchestration 1.28.26) limits Git text metadata reads to 64 KiB and declines store and diff cache reuse for symlinks, non-regular files or files that change during a read.

- `openspec-delivery` 1.29.1 in `openspec-development` 1.29.1 fixes companion discovery. `companionDeclaration` now accepts declared files inside their own package, such as `wiki-delivery-sync/scripts/scaffold.mjs`, while excluding the package's canonical `SKILL.md`. The scaffold lacks an exact version assertion, so `verifyMechanicalCompanions` still rejects edits to it. Include the scaffold explicitly in Goal Contract scope for wiki version bumps.

- Wiki delivery sync and CLI 1.32.2 in delivery-operations 1.40.2 support citations to pinned manual titles. When a manual snapshot includes `title_sha256`, callers building an analysis envelope must supply matching title bytes alongside the body. Body-only input fails closed for these snapshots. Snapshots without a title pin still accept the body alone.

- Wiki delivery sync and CLI 1.32.1 in delivery-operations 1.40.1 reverify retained approvals and revocations during offline wiki-check. Decisions that need live GitHub evidence fail the offline check.

- Supervisor 1.24.0 in delivery-operations 1.40.0 adds a standalone evaluator for a separately authorized contribution check on a qualified Linux host. Ordinary intake stays non-executing.

- Wiki delivery sync and CLI 1.32.0 and Supervisor 1.23.0 in delivery-operations 1.39.0 require a current operator decision for external intake promotion and planning. Source, policy or reviewed outcome changes require renewal.

- Wiki delivery sync and CLI 1.31.0 and Supervisor 1.22.0 in delivery-operations 1.38.0 add optional isolated requirements analysis. Operators can review private suggestions against snapshot citations. Unverified isolation leaves only manual inspection.

- Wiki delivery sync and CLI 1.30.0 in delivery-operations 1.37.0 add private evidence snapshots for issues, opt-in PRs and declared manual transfers, with explicit seven-day shared retention.

- Wiki delivery sync and CLI 1.29.0 and Supervisor 1.21.1 in delivery-operations 1.36.0 verify private Hermes Supervisor profiles against the vault, project and repository before dispatch.

- OpenSpec Delivery 1.29.0 in openspec-development 1.29.0 seals foreign PR submissions, renews reviews and verifies merge, squash and rebase receipts offline in a separate store.

- Wiki delivery sync and CLI 1.28.0 and Supervisor 1.21.0 in delivery-operations 1.35.0 track reviewed fork PRs in Contributed, check upstream CI and leave integration to external maintainers.

- Wiki delivery sync and CLI 1.27.0 in delivery-operations 1.34.0 check external-store CLI minimums and skill freshness independently. Supervisor readiness can now verify tracked Windsurf routes without deleting them.

- Wiki delivery sync and CLI 1.26.0 in delivery-operations 1.33.0 add opt-in Hindsight setup for pairing and wiki Supervisors. `wiki-check` scans staged and working files including `.toml`, `.ini`, `.conf`, `.jsonc` and `.env` for private `/mcp` URLs and `Authorization: Bearer` tokens and redacts findings. Upgrade reports missing starter ignore rules.

- Supervisor 1.20.0 and wiki-delivery-sync and CLI 1.25.0 in delivery-operations 1.32.0 check OpenSpec installation, project minimum and skill freshness before wave admission.

- Require OpenSpec 2.4.1 for CI, installation and wiki readiness. Update
  openspec-delivery and openspec-development to 1.28.0, openspec-next to
  0.11.4, wiki-delivery-sync and its CLI to 1.24.0, and delivery-operations to 1.31.0.
- Autonomous Implementation Review 0.38.25 (autonomous-orchestration 1.28.25)
  rechecks incomplete Windows Job snapshots within existing deadlines and
  reports bounded helper failure details for native CLI probes.
- Check Windows and macOS suite calibration before CI. Wiki delivery sync
  1.23.0 (delivery-operations 1.30.0) ignores probe-only claim scaffolds
  for solo operators, recognizes inline external tags and validates recap paths.
- Streamline the [quickstart](README.md) and move version checks, installation recipes and launch controls into [linked technical guides](docs/environment-preparation.md).
- Add a 21-page documentation site, raw Markdown guides and a linked
  llms.txt index to the Pages distribution and parity checks.
- Support OpenSpec 2.4.1 checkout settings, effective store diagnostics and
  global edit protection in wiki-delivery-sync 1.22.0 and release-train-supervisor
  1.19.0 (delivery-operations 1.29.0) and openspec-delivery 1.27.0
  (openspec-development 1.27.0).
- Add portable, Codex and Cursor plugin descriptors, Windsurf and Copilot
  routes, and a [host installation and isolation guide](docs/harnesses.md).

- Ship session rotation, wave retrospectives, online main CI checks and
  previewed runtime adoption and replacement in wiki-delivery-sync 1.21.0
  and delivery-operations 1.28.0.


- Inspect nested and retired specs across Git roots, custom change metadata,
  presets and lifecycle trust offline in wiki-delivery-sync 1.20.0 and
  delivery-operations 1.27.0.
- Guard OpenSpec lifecycle actions against unauthorized work and verify
  spec drift across separate store and product commits, including retired
  capabilities. `release-train-supervisor` 1.18.0 ships in
  `delivery-operations` 1.27.0. The updated lifecycle policy ships in
  `openspec-delivery` 1.26.0 in `openspec-development` 1.26.0.

- Reserve operator alerts for Supervisor governance decisions. In
  `delivery-operations` 1.26.0, `release-train-supervisor` 1.17.0 silences
  Codex on Windows Core and documents quiet Orca and POSIX Herdr dispatch.
- Resolve OpenSpec 2.4 shared and dedicated pointers and report ignored
  declarations, missing references and CLI readiness offline in
  `wiki-delivery-sync` 1.19.0 (`delivery-operations` 1.26.0).

- Verify external Git-backed OpenSpec plans, product changes and archive
  receipts without adding delivery files to a fork. `openspec-delivery`
  1.25.0 ships in `openspec-development` 1.25.0.

- Coordinate forks without product-side delivery files. `wiki-delivery-sync`
  1.18.0 resolves external OpenSpec stores and `release-train-supervisor`
  1.16.0 documents dispatch and review in `delivery-operations` 1.25.0.

- Reject unsafe drift summaries and quote checked findings in Later briefs.
  `wiki-delivery-sync` 1.17.1 and `release-train-supervisor` 1.15.1
  (`delivery-operations` 1.24.1) clarify audit activation and how to cite missing behavior.

- Require the Delivery byte ceiling to track every reduction. Record the
  planning rubric on Hermes and Pi launches in `autonomous-implementation-review`
  0.38.24 (`autonomous-orchestration` 1.28.24) and preserve earlier evidence.

- Add Zoom-Out and Comprehension to pre-freeze planning review in
  `autonomous-implementation-review` 0.38.23 (`autonomous-orchestration` 1.28.23).
  `openspec-delivery` 1.24.25 (`openspec-development` 1.24.25) carries advisory
  findings to finish. Earlier review launches retain their original prompts.

- Add scoped spec drift review at wave closeout in `wiki-delivery-sync` 1.17.0
  and `release-train-supervisor` 1.15.0 (`delivery-operations` 1.24.0).
  Confirmed, cited findings can become deduplicated Later briefs.

- Check every packaged `SKILL.md` for size during candidate preflight. Warn at
  20,400 bytes and fail above 24,000 bytes, with a fail-only ceiling of
  30,154 bytes for `openspec-delivery`.

- Split pure checks across existing modules in `autonomous-implementation-review`
  0.38.22 (`autonomous-orchestration` 1.28.22), retaining all 44 files.

- Move pure delivery checks into existing modules in `openspec-delivery` 1.24.24
  (`openspec-development` 1.24.24), keeping all 45 packaged files.

- Move pure request, export, parent review and replay checks into the existing
  parser module in `autonomous-implementation-review` 0.38.21
  (`autonomous-orchestration` 1.28.21), retaining 44 packaged files.

- Move worktree matching, setup hints, Wave-Train parsing and Core prompt checks
  into existing modules in `wiki-delivery-sync` 1.16.7 and `release-train-supervisor`
  1.14.4 (`delivery-operations` 1.23.8), retaining 38 and 23 packaged files.

- Split pure validation and reporting helpers across existing modules in
  `openspec-delivery` 1.24.23 (`openspec-development` 1.24.23), retaining all 45 files.

- Separate Git parsing, usage accounting and native diagnostics in `autonomous-implementation-review` 0.38.20
  (`autonomous-orchestration` 1.28.20) while retaining all 44 packaged files.

- Split pure wiki validation and parsing helpers in `wiki-delivery-sync` 1.16.6
  (`delivery-operations` 1.23.7) while retaining all 38 packaged files.

- Separate PR, UI and spec promotion checks from I/O in `openspec-delivery`
  1.24.22 (`openspec-development` 1.24.22), retaining all 45 packaged files.

- Reduce reviewer script sizes and remove import cycles in `autonomous-implementation-review`
  0.38.19 (`autonomous-orchestration` 1.28.19). All 44 files remain packaged.

- Split worktree, spend and runtime checks in `autonomous-implementation-review`
  0.38.18 (`autonomous-orchestration` 1.28.18) while retaining all 44 files.

- Extract and test lineage, receipt and readiness checks in `openspec-delivery`
  1.24.21 (`openspec-development` 1.24.21). The package still ships 45 files.

- Split delivery and planning checks into reusable helpers in `openspec-delivery`
  1.24.20 (`openspec-development` 1.24.20) while preserving existing entrypoints.

- Extract stream auditing and request schemas in `autonomous-implementation-review`
  0.38.17 (`autonomous-orchestration` 1.28.17). Verify both helpers and retain
  historical runtime replay in `openspec-delivery` 1.24.19 (`openspec-development` 1.24.19).

- Warn at 46,000 bytes and reject scripts above 50,000 bytes in delivery,
  reviewer and wiki packages. Allow 46 delivery files and 45 reviewer files.
  Restore two-space indentation and share strict JSON parsing in
  `autonomous-implementation-review` 0.38.16 (`autonomous-orchestration` 1.28.16).

- Pin OpenSpec 2.4.0 and verify preset and store help plus update previews.
  Document operator review and Driver ownership in `openspec-delivery` 1.24.18
  and `openspec-next` 0.11.3, bundled in `openspec-development` 1.24.18.

- Recover byte headroom in reviewer spend, preflight, worktree, and input
  handling through in-file consolidation. Update
  `autonomous-implementation-review` to 0.38.15 and
  `autonomous-orchestration` to 1.28.15.

- Bring protected finish, delivery preflight, and delivery CLI below 40,000 bytes
  through in-file consolidation. Update OpenSpec Delivery and its Claude
  development bundle to 1.24.17.

- Bring orchestration core, review runtime, and terminal adapter scripts below
  40,000 bytes through in-file consolidation.

- Recover byte headroom in worker handoff, Direct-CLI adapters, review
  preflight and native reviewer supervision. Update
  `autonomous-implementation-review` to 0.38.13 and
  `autonomous-orchestration` to 1.28.13.

- Recover byte headroom in PR-fix lineage, change guard, and finish readiness.
  Update `openspec-delivery` and `openspec-development` to 1.24.16.

- Recover byte headroom in the wiki CLI, overlap checks, and environment
  probe. Update `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.16.5
  and `delivery-operations` to 1.23.6.

- Recover byte headroom in four reviewer scripts by sharing worktree,
  spend ledger, receipt replay, and packet export helpers. Update
  `autonomous-implementation-review` to 0.38.12 and
  `autonomous-orchestration` to 1.28.12.

- Recover byte headroom in the delivery CLI and protected finish scripts and
  cap the reviewer skill at 5,500 characters in the well-known package test.
  Update `openspec-delivery` and `openspec-development` to 1.24.15.

- Validate native supervisor settlement fields before they reach reviewer
  diagnostics and shorten the reviewer skill to recover character headroom.
  Update `autonomous-implementation-review` to 0.38.11 and
  `autonomous-orchestration` to 1.28.11.

- Report the outcome, quiescence, exit code and optional signal when a native
  reviewer metadata probe fails its settlement check. Keep captured child output
  private. Update `autonomous-implementation-review` to 0.38.10 and
  `autonomous-orchestration` to 1.28.10.

- Retry allowlisted HTTP errors during `pr-watch` only when GitHub CLI stderr
  reports the status. Keep EOF retries tied to stderr, including when the
  command error message echoes an HTTP status. Update `openspec-delivery` and
  `openspec-development` to 1.24.14.

- Retry incomplete check-run rollups during exact-head `pr-watch --settle-all`
  polling and report persistent mismatches as unverified at the deadline.
  Update `openspec-delivery` and `openspec-development` to 1.24.10.

- Share string-only detection of GitHub issue intake slugs. Cover unpinned
  brief promotion, wave exclusion, and rejected label snapshots with
  regression tests. Update `wiki-delivery-sync` and `@grewety/delivery-wiki`
  to 1.16.4 and `delivery-operations` to 1.23.5.

- Recognize confirmed runner-acquisition cancellations after Actions runs and
  jobs become terminal, reconciling stale active rollup entries by exact
  terminal job URL.
  Include rollup-only active check details in `activeChecks`.
  Update `release-train-supervisor` to 1.14.3 and
  `delivery-operations` to 1.23.4.

- Verify complete label snapshots during GitHub issue intake and block
  unpinned intake briefs from promotion and wave selection. Update
  `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.16.3 and
  `delivery-operations` to 1.23.3.

- Harden private record I/O with validated read limits, canonical recovery
  paths, and same-directory staging custody checks. Update
  `release-train-supervisor` to 1.14.2, `wiki-delivery-sync` and
  `@grewety/delivery-wiki` to 1.16.2, and `delivery-operations` to 1.23.2.

- Harden GitHub issue intake against comment-only updates, cap the open issue
  listing, and enforce approval association and intake pin checks. Recover wiki
  runtime script headroom. Update `wiki-delivery-sync` and
  `@grewety/delivery-wiki` to 1.16.1 and `delivery-operations` to 1.23.1.

- Add trusted public GitHub issue intake with maintainer approval, revision
  pins, hold and closure detection, and bounded quarantine writes. Update
  `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.16.0 and
  `delivery-operations` to 1.23.0.

- Tolerate up to 60 seconds of clock skew in heartbeat observations and live
  portfolio digest governance counts. Bind repeat Refinery rebases to a fetch
  at or after merge admission. Keep the claim locked after merge until
  integrated main CI passes or an authorized operator records a forced recovery
  with an identity and reason. Wave-Train claims support strict
  decision-root pinning and change scoping. The decision directory passed to
  `privateRecordsRoot` by `claimWave` must be absolute and outside Git checkouts.
  Update `release-train-supervisor` to 1.14.1, `wiki-delivery-sync` and
  `@grewety/delivery-wiki` to 1.15.2, and `delivery-operations` to 1.22.1.

- Add private async Decision Cards for Wave-Train governance and an optional,
  separately qualified Hermes Supervisor route. Update `release-train-supervisor`
  to 1.14.0, `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.15.1, and
  `delivery-operations` to 1.22.0.

- Add an offline heartbeat for advisory dispatch and measured improvement signals,
  require a keep-or-revert ROI check, and add daily and weekly portfolio digests.
  Update `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.15.0,
  `release-train-supervisor` to 1.13.0, and `delivery-operations` to 1.21.0.

- Add private multi-repository portfolio planning, rolling spend and run budgets,
  failure quarantine, and a serialized Refinery checklist for protected integration.
  Update `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.14.0,
  `release-train-supervisor` to 1.12.0, and `delivery-operations` to 1.20.0.

- Add four portable worktree lifecycle stages and opt-in execution through
  `scripts/worktree-lifecycle.mjs`. Extend read-only `env-probe` with Worktrunk
  (`wt`) and `herdr-worktrunk` discovery. Update `wiki-delivery-sync` and
  `@grewety/delivery-wiki` to 1.13.0 and `delivery-operations` to 1.19.0.

- Extend `env-probe` and its Workspace & Multiplexer Setup section with
  read-only Orca and Herdr inspection and opt-in workspace onboarding. Update
  `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.12.0 and
  `delivery-operations` to 1.18.0.

- Add the offline `env-probe` inventory, agent-guided private `_meta/local.md`
  onboarding and Configuration Overview Report. Bump `wiki-delivery-sync`
  and `@grewety/delivery-wiki` to 1.11.0 and `delivery-operations` to 1.17.0.

- Defer PR snapshot runner-annotation reads until review threads and active
  checks are ruled out, and withhold rerun advice when terminal evidence leaves
  a check failure unexplained. Recover contained review spec headroom and
  clarify release train supervision requirements. Update
  `release-train-supervisor` to 1.11.5 and `delivery-operations` to 1.16.7.

- Classify downstream `verify` failures caused by confirmed runner-acquisition
  outages and recover delivery wiki specification headroom. Update
  `release-train-supervisor` to 1.11.3 and `delivery-operations` to 1.16.5.

- Wait for delayed required aggregate checks while exact-head checks are
  still running and fail closed on missing terminal or ambiguous evidence.
  Update `openspec-delivery` and `openspec-development` to 1.24.9,
  `release-train-supervisor` to 1.11.2, and `delivery-operations` to 1.16.4.
- Clarify when expired wiki brief leases may be replaced automatically.
- Restore wiki runtime script headroom in `wiki-delivery-sync` and
  `@grewety/delivery-wiki` 1.10.3, bundled in `delivery-operations` 1.16.3.
- Tighten delivery wiki and release train supervision specs while retaining
  their requirements, scenarios and fail-closed conditions.
- Resolve physical CLI entrypoints across symlinked and junctioned installs.
  Ship `openspec-delivery` 1.24.8 and `autonomous-implementation-review` 0.38.8
  in `openspec-development` 1.24.8 and `autonomous-orchestration` 1.28.8.
  Diagnose missing archive dependencies in linked worktrees and restore the
  integration spec's fail-closed wording within 34,000 bytes.
- Rebalance Windows and macOS native test shards using Wave 25 measurements.
- Give OpenSpec Delivery scripts 4,000 bytes of headroom under the 46,000-byte
  cap and tighten the integration spec while preserving its requirements and
  scenarios. Ship `openspec-delivery` 1.24.7 in `openspec-development` 1.24.7.
  Synchronize import-safe setup and discovery wrappers in
  `autonomous-implementation-review` 0.38.7 (`autonomous-orchestration` 1.28.7).
- Give every reviewer script at least 4,500 bytes of headroom under the
  46,000-byte cap in `autonomous-implementation-review` 0.38.6
  (`autonomous-orchestration` 1.28.6). Restore the reviewer package inventory
  checks, correct the implementer reference outline, and use long-path handling
  in the Windows Python fixture.
- Project current spec sizes after OpenSpec archive and check native CI shard
  expectations in the local candidate gate.
- Share Windows long-path handling and cancellation across reviewer transports
  and timeout ranges. Use plain working directories through 258 characters,
  handle long UNC paths and preserve plain batch paths. Consolidate three
  reviewer guides and ship 42 files in `autonomous-implementation-review`
  0.38.5 (`autonomous-orchestration` 1.28.5). Update reviewer reference links
  in `openspec-delivery` 1.24.6 and `openspec-next` 0.11.2
  (`openspec-development` 1.24.6).
- Rebalance Windows and macOS native test shards with Wave 22 job timings and
  guard separation of the leading suites from the former slowest jobs.

- Consolidate five delivery guides and move checkout and feasibility checks
  into existing modules. Reduce delivery to 44 files in `openspec-delivery`
  1.24.5 and update `openspec-next` links in 0.11.1
  (`openspec-development` 1.24.5).
- Add help to the archive, candidate and PR snapshot commands. Report candidate
  headroom alerts in JSON and harden native Windows reviewer launch.
  Update `release-train-supervisor` to 1.11.1 (`delivery-operations` 1.16.2).

- Restore script headroom in `openspec-delivery` 1.24.4
  (`openspec-development` 1.24.4) by moving continuation, publication,
  and promotion logic into existing modules while preserving delivery behavior.
- Close verified stale Supervisor panes after a focused Orca or Herdr successor
  starts and ingests its prompt. Document the pre-push sibling update and
  targeted Driver gates.
- Accept `--json` in the read-only PR snapshot and retry transient observation
  drift once. Update `release-train-supervisor` to 1.11.0 and
  `delivery-operations` to 1.16.0.
- Add a read-only exact-head PR, CI, review and Actions health snapshot in
  `release-train-supervisor` 1.9.1 (`delivery-operations` 1.14.1).
- Consolidate private reviewer and worker helpers and retain review package
  headroom in `autonomous-implementation-review` 0.38.3
  (`autonomous-orchestration` 1.28.3). Verify both runtime inventories with
  `openspec-delivery` 1.24.3 (`openspec-development` 1.24.3).
- Add the local pre-review candidate self-gate (`scripts/check-candidate.mjs`,
  `npm run check:candidate`) with `openspec-delivery` 1.24.2 in
  `openspec-development` 1.24.2.
- Allow recognized synthetic paths in tracked review fixtures while rejecting
  operator paths and identifiers in `autonomous-implementation-review` 0.38.2
  (`autonomous-orchestration` 1.28.2).
- Fix Windows Job settlement during process rundown and allow more time for
  supervisor startup and settlement in `autonomous-implementation-review`
  0.38.1 (`autonomous-orchestration` 1.28.1) and Windows shim discovery in
  `openspec-delivery` 1.24.1 (`openspec-development` 1.24.1).
- Add a multi-client, read-only worktree review command in
  `autonomous-implementation-review` 0.38.0 (`autonomous-orchestration` 1.28.0).
- Automate promotion detection and current-spec identity stamping in
  `openspec-delivery` 1.24.0 (`openspec-development` 1.24.0).

## v1.10.3

### Features

- Preserve wiki commands and starter vault contents across the skill, npm CLI
  and Claude bundle.

### Fixes

- Move pure helpers into existing runtime modules. Keep all wiki scripts at or
  below 41,500 bytes with the same CLI and package inventory.

### Documentation

- Condense the delivery wiki and release train supervision specs and synchronize
  current wiki package and bundle version references.

### Operations and governance

- Ship `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.10.3 in the
  `delivery-operations` 1.16.3 bundle.

## v1.10.2

### Features

- Ship the extracted scaffold path, brief lifecycle and publication evidence
  modules in the skill, Claude bundle, npm package and starter vault.

### Fixes

- Keep wiki runtime scripts below 46,000 bytes and retain upgrade previews for
  older vault inventories.

### Documentation

- Synchronize version references and document runtime ownership of new modules.

### Operations and governance

- Advance `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.10.2 and the
  `delivery-operations` bundle to 1.16.1.

## v1.10.1

### Features

- Apply the Supervisor's zero-confirmation default for reversible engineering
  decisions within existing grants.

### Fixes

- Validate record and staging path containment in `release-train-supervisor`
  1.10.0 and `wiki-delivery-sync` 1.10.1.

### Documentation

- Document the mandatory seven-question end-of-wave retrospective.

### Operations and governance

- Synchronize the wiki npm package and runtime provenance at 1.10.1 and the
  `delivery-operations` bundle at 1.15.0.

## v1.10.0

### Features

- Commit durable wiki brief and log transitions with exact path scope.
- Record intermediate delivery observations in private runtime records.

### Fixes

- Recognize linked wiki worktrees and refuse wave startup when either primary checkout is dirty or a worktree registration is stale.
- Isolate private Windows test directories from inherited temporary-directory ACLs.

### Documentation

- Describe the linked wiki checkout, local commit and runtime observation workflow.

### Operations and governance

- Require clean primary checkouts before wave planning.

## v1.9.0

### Features

- Add protected Git-backed brief leases and roster-controlled claims across machines.

### Fixes

- Require verified publication of transitive prerequisites in the claim-enabled workflow.

### Documentation

- Explain ownership bootstrap, claim recovery, offline evidence, and lease renewal.

### Operations and governance

- Verify custody immediately before authorized publication and preserve local wave dispatch custody.

## v1.8.1

### Features

- None in this patch release.

### Fixes

- Accept equivalent Windows short and long checkout paths while refusing junctions, symbolic links, volume mounts, and mismatched Git roots.
- Report skipped GitHub authentication in offline doctor and keep partial-clone baseline inspection local.
- Keep category-level companion files out of readiness lint's skill package overlap warnings.

### Documentation

- Clarify offline reporting and the `--online` authentication check for doctor.

### Operations and governance

- Verify the packaged doctor and reconcile help from the installed npm shim.

## v1.8.0

### Features

- Scope local wiki reconciliation by change ID or public operator and optionally verify declared GitHub references and commit-pinned PR overlap.
- Add offline readiness checks for Git identity, dependencies, and conflicting next-brief scopes.
- Support explicit Antigravity and Grok skill copies and discover the native Windows Hermes directory.

### Fixes

- Preserve exact OpenSpec freeze inventory checks for native Windows paths.
- Handle transient Windows rename failures for wiki moves and Driver checkpoints while preserving atomic wave claims.
- Distinguish machine-local paths from slash-separated prose in wiki hygiene checks.

### Documentation

- Document shared wiki Git synchronization, per-change worktrees, and separate clones and records for concurrent runtimes.

### Operations and governance

- Verify packages on Linux, macOS, and Windows with isolated fixture environments and LF checkouts.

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
