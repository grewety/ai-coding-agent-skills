---
metadata_version: 1
artifact: design
change: upgrade-openspec-2-4-2-prerequisites-01mae9c36pbynetrjg9qsbqvcn
---

# Design

## Context

The 2.4.2 CLI template sends Explore to create-change for new proposals and project-recovery for missing roots or recovery errors. The installed package has three files. The unchanged router has four. The local update preview asks with empty changes and failures and only legacy-artifacts. The installed detector identifies only the tracked openspec-delivery and openspec-next Windsurf routes.

## Goals / Non-Goals

Deliver one Goal-First outcome across CI, onboarding, package metadata and compatibility evidence. Preserve Node 22.20.0+, scope isolation, explicit store selection, operator decisions, review custody and Driver-only Git and task writes. Exclude unrelated upgrades, new installation routes, release publication, installed-profile changes, forced init or update, historical edits and archive work.

## Decisions

### Release identity and probe

Use @fission-ai/openspec@2.4.2, tag v2.4.2, commit `4f28a56a994ddbcdd647c1639036ab8c8b6d62a6` and `https://registry.npmjs.org/@fission-ai/openspec/-/openspec-2.4.2.tgz` with `sha512-Ys5uQAjCtEnMUw7PD3EfFNTd666hKZB3Rowby/a1/O4aZe3ACiO2rlYXH88XFn5QBRDbBebT3p5wfkejXYGRTQ==`. Keep the temporary CI prefix, ignored install scripts and exact version assertion. Align scripts/build-release-notes.mjs, release links, source checkout commands, ZIP examples and checksums.

Use exact relative-path inventories in tests/openspec-cli-compatibility.mjs for release evidence, core and expanded profiles, both scopes and synthetic controls. Installed SHA-256 observations follow.

| Package file | SHA-256 |
| --- | --- |
| openspec-explore/SKILL.md | 2d80f94adb8c84721520170317a498e189109854d6ca473aed5fb680528dcd46 |
| openspec-explore/references/create-change.md | 2b94bb3cc25cb5e348fa99f0a1d59a21048deae4d14023d9b1f5f9eb678b2644 |
| openspec-explore/references/project-recovery.md | 72dbd6da8398e7bea1166e148b983c2ca851ab8acebb025bf0f998a92f9f8552 |
| openspec/SKILL.md | 3efb997a866ba916c340a5e2f24ed7b9d0576460e13658849c8cb05d51ca6885 |
| openspec/references/answers.md | 859b359660cfad7f8fe3a365ee382428f4ee11e64ad4f65aa3ea891f91962de2 |
| openspec/references/project-config.md | e34469441c3b325a5d62378502a15970ff702e09c013427032a152fa8a76e3e9 |
| openspec/references/where-things-stand.md | 7abd5d2b62a3818a7a8e920d2207e609150564b7fd9c26043e922463380f8371 |

Keep routerFiles and other verified workflow pins. Reject missing, extra, linked or altered references and wrong Claude targets. Preserve lifecycle, repair and cross-scope controls. Treat the single-file assumption as obsolete. Stop on unexplained source, package or behavioral drift.

### Installation and documentation

Correct both the package inventory and Hermes recipe in docs/openspec-installation.md. Limit the raw SKILL.md URL loop and its accepted inputs to the six verified single-file workflows (propose, update, apply, sync, archive and verify). Explicitly reject openspec-explore via this route. Require the complete reviewed skills/openspec-explore/ directory from the pinned checkout, including SKILL.md, references/create-change.md and references/project-recovery.md, through a route that applies normal Hermes security scanning. If unavailable or blocked, stop without partial installation or scanner bypass.

Correct the router reference count from two to three (answers.md, project-config.md and where-things-stand.md). Rename the heading to OpenSpec 2.4.2 project settings and replace #openspec-241-project-settings with #openspec-242-project-settings. Cover escaped pins and package expectations in tests/openspec-delivery.test.mjs, tests/release-notes.test.mjs, tests/documentation.test.mjs and tests/wiki-bootstrap-installers.test.mjs.

Synchronize openspec-next 0.11.5 across skills/software-development/openspec-next/SKILL.md, docs/claude-installation.md, docs/environment-preparation.md, docs/openspec-installation.md, docs/openspec-workflow.md, docs/worker-runtime.md, tests/release-notes.test.mjs and tests/well-known-skills.test.mjs.

### Readiness and distribution

The Supervisor host must already run openspec 2.4.2 before Driver work or the live probe. Never run openspec init --force or openspec update --force.

Raise both wiki-env-probe.mjs readiness floors and output. Exercise stable 2.4.1 rejection, 2.4.2 acceptance, later stable releases, higher project pins, prereleases and malformed output. Only exact 2.4.2 read-only readiness can accept a sole legacy-artifacts prompt after bounded link-free committed route and target verification, empty changes and failures and absent or empty global changes. Fail closed on other artifacts or unverifiable data. Setup always stops on prompts.

Use patch increments for prerequisite corrections. Align openspec-delivery and openspec-development 1.29.3, openspec-next 0.11.5, release-train-supervisor 1.25.1, wiki-delivery-sync and delivery-wiki-cli 1.33.1 including scaffold, and delivery-operations 1.41.1. Update both category contracts, skill entrypoints, delivery policy, Driver safeguards, local environment onboarding, root contract, README, affected docs and docs-lab, Claude marketplace and core-only portable, Agents, Codex and Cursor manifests and catalogs. Include the applicable root mechanical companions, new changelog entry and matching tests. Preserve bundle isolation and existing changelog bytes. Apply current spec updates through the five native deltas at authorized sync.

## Risks / Trade-offs

Keep edits length-neutral or smaller in the integration and delivery-wiki specs, AGENTS.md, wiki-delivery-sync/SKILL.md (20,347 bytes) and openspec-delivery/SKILL.md. Keep root AGENTS.md below 30,720 warning and within 32,768 bytes, README within 300 lines and 16,000 bytes, Delivery within 30,008 bytes and projected integration, wiki and supervision specs within 34,500, 36,000 and 34,000 bytes respectively. Lower applicable ratchets on shrink. Require zero headroomAlerts. Preserve all other package limits. Roll back coordinated repository changes together if qualification fails.

## Goal Contract

The sole outcome requires the above behavior and passing affected node --test suites covering CI supply chain, release notes, setup, delivery runtime and operations, supervision, briefs, packaging, discovery, bootstrap, documentation and harness parity. Run npm run build, openspec validate --all --strict, npm run validate:openspec -- --require-issue and npm run check:candidate -- --base origin/main --json after final edits. Check current pins, escaped patterns, links and historical exclusions.

The Windows Driver captures the separately authorized live Linux gate from the worktree with `wsl -d Ubuntu -- bash -c ". ~/.nvm/nvm.sh && node tests/openspec-cli-compatibility.mjs"`. This invokes the same entrypoint as `npm run test:openspec` in WSL2 Ubuntu. Sourcing `. ~/.nvm/nvm.sh` selects Linux Node >= 22.20.0 and its sibling Linux npm without hardcoding a host username. Keep the probe's credential-free HOME, USERPROFILE and XDG_CONFIG_HOME isolated.

Append `--offline-controls` inside the quoted command for the offline check. The draft check used Node v26.15.1, Git 2.43.0 and curl 8.5.0. Missing or failed live Linux qualification on OpenSpec 2.4.2 blocks finish-readiness even when offline controls pass.

Use integrated AGENTS.md token accounting (budget.mode "tokens") with maxReviews 12 and Goal Contract limits of 95 minutes and 3 corrections, subject to tighter integrated limits and phase grants. No spend or launch authority follows. Stop on scope drift, exhausted limits or weakened protections.

### charter.boundaries

- Read-only sandbox cannot execute shell commands or rehash external files
- Supervisor owns independent charter-v1 review before freeze. Approval and bounded execution authority remain separate. Require exact-candidate review before finish. This draft grants no implementation, commit, remote writes or publication.
