# Changelog

## Unreleased

- Add project custom review gates, exact-commit evidence checks and wave recap summaries with drafts for recurring findings. Update release-train-supervisor to 1.28.0, wiki-delivery-sync and @grewety/delivery-wiki to 1.37.0 and delivery-operations to 1.45.0.

- Add optional project brief review before Next and Now promotion, a read-only `brief-review-hash` command and review diagnostics in wave planning, audits and strict checks. Update `release-train-supervisor` to 1.27.1, `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.36.0 and `delivery-operations` to 1.44.0.

- Add backlog revisit with a read-only audit, guarded brief deletion and reprioritization, and an operator-approved Backlog Revisit Card. Update `release-train-supervisor` to 1.27.0, `wiki-delivery-sync` and `@grewety/delivery-wiki` to 1.35.0 and `delivery-operations` to 1.43.0.

- Add read-only Supervisor `next`, wiki JSON `nextHint` and milestone guidance. Update `release-train-supervisor` 1.26.0, `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.34.0 (`delivery-operations` 1.42.0), `openspec-delivery` and `openspec-development` 1.29.6, `openspec-next` 0.11.6, `capability-wireframes` 1.5.2 and `autonomous-implementation-review` 0.38.31 (`autonomous-orchestration` 1.28.31).

- Split wiki host probes, document hygiene and contribution evidence checks into portable modules. Include them in starter vault upgrades with `wiki-delivery-sync` and `@grewety/delivery-wiki` 1.33.5 (`delivery-operations` 1.41.6). Flag Python 3.9 realpath incompatibilities and advise on long scripts during candidate checks.

- Report cumulative instruction sizes and skill line counts from shared repository limits. Move Delivery procedures into linked guides and align the portable package check with the 60-file allowance in `openspec-delivery` 1.29.5 (`openspec-development` 1.29.5).

- Recheck Windows Core directory identity before control reads and settlement publication and reject unsafe or incomplete POSIX spawn files in `autonomous-implementation-review` 0.38.30 (`autonomous-orchestration` 1.28.30).

- Verify the Wave-Train directory before syncing claims in `release-train-supervisor` 1.25.2 (`delivery-operations` 1.41.5). Limit Git config hashing to regular files up to 1 MiB in `autonomous-implementation-review` 0.38.29 (`autonomous-orchestration` 1.28.29).

- Allow POSIX group-writable (`0775`) executables and ancestors under a verified `0700` user-owned directory or sole-member User Private Group (local `files` identity sources, accepting SELinux `.` markers while rejecting ACL `+` and extended attribute `@` markers, world write, and shared groups; `inspectPinnedFile()` remains strict) in `openspec-delivery` 1.29.4 (`openspec-development` 1.29.4) and `autonomous-implementation-review` 0.38.28 (`autonomous-orchestration` 1.28.28).

- Share private wiki bindings across Windows, WSL2, Linux and macOS with platform-specific repository and OpenSpec store roots (`wiki-delivery-sync` and `@grewety/delivery-wiki` 1.33.4, `delivery-operations` 1.41.4).

- Preview strict wiki checks before upgrading, allow MCP documentation links and parked PR history, and guide active fork submissions into Contributed (`wiki-delivery-sync` and `@grewety/delivery-wiki` 1.33.3, `delivery-operations` 1.41.3).

- Add POSIX Herdr Core inspection and separately qualified Linux Codex sessions in `autonomous-implementation-review` 0.38.27 (`autonomous-orchestration` 1.28.27).

## v1.33.2

This milestone release rolls up **479 commits** since `v1.7.2` (2026-12-03), upgrading the baseline to **OpenSpec 2.4.2** on Node 22.20.0+ and bringing end-to-end multi-repo release-train supervision, cross-platform Orca/Herdr/Windows Core support, zero-footprint fork and external contribution workflows, a 21-page documentation site, and hardened supply-chain publishing.

> **Upgrade highlights:** OpenSpec **2.4.2+** (Node **22.20.0+**) is now required. Token-based npm publishing has been retired in favor of **OIDC Trusted Publishing** (`DELIVERY_WIKI_NPM_MODE=oidc`). Existing managed vaults should preview and upgrade with `delivery-wiki upgrade --root <vault> --dry-run` (or `wiki.mjs upgrade`) instead of editing managed scripts in place.

### Features

- **Portable delivery wiki & multi-repo coordination (`wiki-delivery-sync` / `@grewety/delivery-wiki` 1.33.2, `delivery-operations` 1.41.2):**
  - Added the offline `env-probe` inventory, agent-guided private `_meta/local.md` onboarding, Configuration Overview Report, and read-only Orca/Herdr/Worktrunk (`wt`, `herdr-worktrunk`) discovery with opt-in workspace onboarding.
  - Added four portable worktree lifecycle stages via `scripts/worktree-lifecycle.mjs` (`after_create`, `before_run`, `after_run`, `before_remove`) and committed durable wiki brief/log transitions with exact path scoping and private runtime records.
  - Added protected Git-backed brief leases and roster-controlled claims across machines, scoped local reconciliation (by change ID, public operator, GitHub refs, and commit-pinned PR overlap), and offline readiness checks for Git identity, dependencies, and conflicting `next/` brief scopes.
  - Added portable Option A Supervisor dispatch requests for verified waves alongside compact agent runbooks and separate human guides, while keeping managed runtime upgrades from overwriting local instructions.
  - Added session rotation, wave retrospectives, online `main` CI checks, previewed runtime adoption/replacement, nested & retired spec inspection across Git roots, and opt-in Hindsight episodic memory setup for pairing and wiki Supervisors.
  - Added offline heartbeat advisory dispatch, measured keep-or-revert ROI checks, daily/weekly portfolio digests, multi-repository portfolio planning with rolling spend/run budgets, failure quarantine, and a serialized Refinery checklist for protected integration.
- **External contribution intake & zero-footprint fork workflows:**
  - Added trusted public GitHub issue intake with maintainer approval, revision pins, hold/closure detection, bounded quarantine writes, private evidence snapshots (issues, opt-in PRs, declared manual transfers with seven-day shared retention), and digest-bound manual title citations.
  - Added optional isolated requirements analysis with snapshot citations, operator-decision gates for intake promotion/planning, and a standalone evaluator for separately authorized contribution checks on a qualified Linux host (ordinary intake remains non-executing).
  - Added `briefs/contributed/` tracking for reviewed fork PRs with upstream CI checks (`merge_authority: external`), plus external Git-backed OpenSpec store resolution so forks stay free of product-side delivery files.
- **Release-train supervision & quiet multi-host orchestration (`release-train-supervisor` 1.25.1):**
  - Added private async Decision Cards for Wave-Train governance, an optional separately qualified Hermes Supervisor route with private profile verification against vault/project/repo, and the Supervisor zero-confirmation default for reversible in-grant engineering decisions.
  - Added a read-only exact-head PR, CI, review, and Actions health snapshot (`--json` with single transient-drift retry), scoped spec drift review at wave closeout (turning confirmed findings into deduplicated `Later` briefs), and OpenSpec CLI/minimum/skill-freshness checks before wave admission.
  - Reserved operator alerts for Supervisor governance decisions—silencing Codex on Windows Core and documenting quiet Orca and POSIX Herdr dispatch.
  - Added CLI help for archive, candidate, and PR snapshot commands, plus JSON headroom alert reporting.
- **OpenSpec delivery & multi-client read-only review (`openspec-delivery` 1.29.3, `autonomous-implementation-review` 0.38.26):**
  - Added a multi-client, read-only worktree review command, Zoom-Out and Comprehension checks in pre-freeze planning review (carried forward to finish), and planning rubric recording on Hermes and Pi launches.
  - Automated promotion detection, current-spec identity stamping, and sealing/renewal/offline verification of foreign PR merge, squash, and rebase receipts in a separate store.
  - Supported OpenSpec 2.4 shared/dedicated pointers, checkout settings, effective store diagnostics, and global edit protection.
- **Multi-harness packaging & local installation:**
  - Added portable, Codex, and Cursor plugin descriptors plus Windsurf and Copilot routes, explicit Antigravity and Grok skill copy targets, and native Windows Hermes directory discovery.

### Fixes

- **Windows Herdr Core / standalone safety (`v1.33.2`):** Removed the silent Windows `herdr` → `herdr-core/hc.exe` fallback in `session-rotation.mjs` so standalone `herdr pane ...` commands fail closed when `herdr.exe` is absent.
- **YAML, path containment & private record hardening:**
  - Preserved quotes, backslashes, and issue numbers in generated Markdown headers, and rejected malformed or comment-truncated frontmatter even on ordinary notes.
  - Hardened private record I/O with validated read limits, canonical recovery paths, same-directory staging custody checks, and containment validation across `release-train-supervisor` and `wiki-delivery-sync`.
  - Bounded Git text metadata reads to 64 KiB and declined store/diff cache reuse for symlinks, non-regular files, or files modified during reads.
  - Resolved physical CLI entrypoints across symlinked/junctioned installs, accepted equivalent Windows short/long checkout paths while refusing junctions/symlinks/volume mounts/mismatched roots, and shared Windows long-path handling and cancellation across reviewer transports.
- **Windows execution & Supervisor rotation reliability:**
  - Fixed Windows Job settlement during process rundown, rechecked incomplete Windows Job snapshots within existing deadlines, and reported bounded helper diagnostics for native CLI probes.
  - Handled transient Windows rename failures for wiki moves and Driver checkpoints while preserving atomic wave claims, isolated private Windows test directories from inherited temp ACLs, and fixed `companionDeclaration` discovery for same-package companions.
  - Closed verified stale Supervisor panes only after a focused Orca/Herdr successor starts and ingests its prompt, and refused wave startup when either primary checkout is dirty or a worktree registration is stale.
- **Intake, review & CI polling fail-closed fixes:**
  - Reverified retained intake decision approvals/revocations during offline `wiki-check`, required current operator decisions after source/policy/outcome changes, verified complete label snapshots, blocked unpinned intake briefs from promotion/wave selection, and hardened GitHub issue intake against comment-only updates and unbounded listings.
  - Guarded OpenSpec lifecycle actions against unauthorized work, verified spec drift across separate store and product commits (including retired capabilities), rejected unsafe drift summaries, and verified transitive prerequisite publication in claim-enabled workflows.
  - Fixed `pr-watch` to retry allowlisted HTTP errors and EOFs strictly from GitHub CLI stderr, wait for delayed aggregate checks, retry incomplete check-run rollups under `--settle-all`, defer runner-annotation reads until review threads/active checks clear, and recognize confirmed runner-acquisition cancellations and outages.
  - Tolerated up to 60s of clock skew in heartbeat/portfolio governance counts, bound repeat Refinery rebases to fresh fetches, and locked post-merge claims until integrated `main` CI passes or an operator records forced recovery.
  - Kept category-level companion files out of readiness-lint overlap warnings, distinguished machine-local paths from slash-separated prose in wiki hygiene checks, allowed recognized synthetic paths in tracked review fixtures while rejecting operator paths/identifiers, and reported skipped GitHub auth cleanly in offline doctor.

### Documentation

- Added a **21-page documentation site**, raw Markdown guides, and a linked `llms.txt` index to the GitHub Pages distribution with automated parity checks.
- Streamlined the [README quickstart](README.md) and moved version checks, installation recipes, and launch controls into linked technical guides, alongside a new [host installation and isolation guide](docs/harnesses.md).
- Documented operator-requested MiniMax Code (`mcode`) read-only second opinions, when verified Windsurf routes allow read-only readiness, linked wiki checkout/runtime workflows, shared wiki Git synchronization, ownership bootstrap/claim recovery, offline vs. `--online` doctor behavior, automatic expiry of wiki brief leases, and the mandatory seven-question end-of-wave retrospective.
- Condensed specs and consolidated delivery/reviewer guides while synchronizing bundle and skill version references.

### Operations and governance

- **OpenSpec 2.4.2 baseline & supply-chain hardening:** Upgraded the required baseline through OpenSpec 2.4.0 → 2.4.1 → **2.4.2** (verifying Explore references and scoping Hermes raw URL recipes to the six single-file workflows), retired token-based npm publishing in favor of **OIDC Trusted Publishing**, hardened CI install commands (`--ignore-scripts`), and added the local pre-review candidate self-gate (`scripts/check-candidate.mjs`, `npm run check:candidate`).
- **Cross-OS native verification & shard balancing:** Verified complete packages across Linux, macOS, and Windows with isolated fixture environments and LF checkouts, added Windows/macOS calibration checks before CI, rebalanced native test shards (Waves 22 and 25), and projected post-archive spec sizes inside the local candidate gate.
- **Package & script headroom discipline:** Enforced per-skill `SKILL.md` byte checks (warn 20,400 / fail 24,000, fail-only ceiling on `openspec-delivery` tracking every reduction), script caps (warn 46,000 / fail 50,000 bytes), and package file caps (46 delivery, 45 reviewer, 42 wiki) by extracting pure validation/parsing/reporting/handoff modules and consolidating helpers while preserving CLI entrypoints, two-space indentation, and historical runtime replay.
- **Release versions:** `openspec-delivery` `1.29.3` and `openspec-next` `0.11.5` in `openspec-development` `1.29.3`; `autonomous-implementation-review` `0.38.26` in `autonomous-orchestration` `1.28.26`; `release-train-supervisor` `1.25.1`, `wiki-delivery-sync` `1.33.2`, and `@grewety/delivery-wiki` `1.33.2` in `delivery-operations` `1.41.2`.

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
