---
metadata_version: 1
artifact: design
change: openspec-supervisor-prerequisite-and-2-4-1-delta-evaluation-01m9qp79zyf9q2xefpbdrb0pnh
---

# Design

## Context

The 2.4.0 adoption covered presets and stores. The 2.4.1 upgrade set a numeric floor in wiki-env-probe, which still infers origin from paths and uses --version. Discovery alone leaves admission and skill drift unresolved. The local 2.4.1 npm installation returned schemaVersion 1, version 2.4.1 and install scope global with packageManager npm. The installed version-check module reports standalone scope with a null package manager for standalone binaries.

With background checks disabled, the installed OpenSpec 2.4.1 CLI returned `{"worksets":[],"status":[]}` for `openspec workset list --json`. Its `openspec config list --json` returned a top-level object with `featureFlags`, `profile`, `delivery` and `telemetry`. The probe looks for optional `worksetRoots` at that same level. The observed defaults omitted it. No telemetry values or private paths are retained.

The OpenSpec 2.4.1 `openspec update --dry-run --json` observation had the shape `{"changes":[],"notes":[...],"failures":[],"asks":true}`. The legacy artifacts prompt blocked unattended admission despite empty change and failure lists. Notes may be absent, but must be an array when supplied. Require `asks: false`, empty changes and failures, and an empty `globalSkills.changes` array whenever global skill evidence is present.

## Goals / Non-Goals

Give the Supervisor a repeatable, actionable result for each managed checkout before reserving work. Preserve manual diagnostics, existing installation choices and the Node 22.20.0+ runtime for repository scripts. No new store, opener, installer automation, remote check by default or interactive UI.

## Decisions

### Admission

Reuse one bounded shell-free probe across env-probe, startup, wiki doctor and wave-plan --readiness-lint. Resolve the first effective executable using platform search rules. Follow POSIX links for attribution and use the known npm JS entry with Node for Windows shims. Never execute arbitrary shell text or skip an earlier broken executable to find a passing one. Prefer version --json and validate schema, numeric stable version and install evidence. Permit anchored --version only for unsupported subcommands with independently classified origin. Malformed, conflicting or failed evidence blocks readiness.

Use the higher of 2.4.1 and the adopting project's verified minimum. Document a machine-readable project pin in the managed checkout's AGENTS.md for higher floors and use the distribution baseline in its absence. Reject ambiguous or invalid declarations. Compare numeric triples per project, including patch and major transitions. Report required and observed versions, origin and remediation without sharing local paths. A newer release seen via explicitly authorized --online discovery cannot change a pin.

Inspect update --dry-run --json in the bound checkout with offline settings and the effective skill scope. Treat failed or malformed output, failures, asks, pending skill changes and edited or unverifiable global files as blockers. Report legacy artifacts separately. This planning session's explicit legacy-artifact disposition grants no general exception. Never update, install or force repair. Keep inspection available, exclude blocked projects from admission and require fresh evidence before claim or dispatch.

### OpenSpec 2.4.1 evaluation matrix

Evidence comes from the installed CLI help, command and option registry, global-config and project-config declarations and version-check implementation. The inventory includes inherited commands so no release attribution depends on a guessed introduction date. Adopt deterministic local evidence that closes a readiness gap. Retain existing governed workflows. Defer host mutations, interactive features and new custody models until separately qualified. Common help, --no-color and --json formatting convey no authority.

| Surface and options | Decision | Reason and boundary |
| --- | --- | --- |
| version --json, -V/--version, version --check | Integrated in this change | Offline identity first. Registry checks need explicit online permission and remain advisory. |
| install [version] | Integrated in this change | Document operator-selected pinned standalone installation and PATH verification alongside npm. No installer invocation by probes. |
| workset create --member --tool, list/ls --json, open --tool, remove --yes | Integrated in this change | Personal views only. Check approved worksetRoots and exclude the primary product checkout, linked worktrees and external stores. Never enumerate private members in reports or launch an opener during admission. |
| store setup --path --[no-]init-git --remote, register --id --yes, unregister, bind, unbind, remove --yes, list, doctor | Already integrated | Explicit store selection and independent registration checks remain mandatory. Mutations need separate authority. |
| doctor, context, --store | Already integrated | Verify the effective root. Defer context --code-workspace --force exports because they write local bindings. |
| init --tools --language --profile --scope --[no-]copilot-cloud --no-animation --force, update --dry-run --json --force | Already integrated | Preserve scoped installation and preview rules. This change consumes preview evidence only. Forced operations require a separate Operator decision. |
| preset add/update/extract, lifecycle actions --at --store | Already integrated | Retain reviewed preset pins, action digest and phase limits. |
| new change --description --goal --preset --schema --store, list --changes --specs --archived --all --sort --store | Already integrated | Keep pre-minted identity, collision checks and selected schema. Optional goal text cannot approve work. |
| status --change --all --schema --json, instructions [artifact/create/apply/archive] --change --schema --preset --json | Already integrated | Use native planning readiness and guidance with sticky --store where selected. |
| show --type --json --deltas-only --requirements-only --diff --requirements --no-scenarios --requirement --no-interactive --store | Already integrated | Read-only inspection. Filtered output cannot replace complete review inputs. |
| validate --all --changes --specs --archived --report --type --strict --concurrency --no-interactive --store, archive --yes --skip-specs --no-validate --store | Already integrated | Preserve strict gates and separate finish authority. Skip flags cannot weaken checks. |
| schemas --json --store, templates --schema --json | Deferred | Native inspection suffices. Consider a schema provenance brief if template overrides need automated comparison. |
| schema which --all, validate --verbose, fork --force, init --description --artifacts --[no-]default --force | Deferred | Experimental schema management needs independent migration and rollback evidence. |
| change and spec show/list/validate, --long, --strict and show filters | Deferred | Top-level commands already cover inspection and validation. Avoid duplicate adapters. |
| config --scope path/list/get | Already integrated | Inspect effective settings locally without publishing values. |
| config set --string --allow-unknown, unset, reset --all --yes, edit, profile | Deferred | Machine writes and interactive preferences need operator ownership. |
| completion generate/install --verbose/uninstall --yes, internal __complete, view --store, experimental --tool --no-interactive, feedback --body | Deferred | Shell state, TUI, hidden interfaces and outbound feedback add no admission evidence. |

| Configuration | Decision | Treatment |
| --- | --- | --- |
| Checkout skillsScope, githubCopilot and store, effective schema, context, rules, operations.apply/archive and lifecycle | Already integrated | Preserve checkout versus store ownership and guidance-only semantics. |
| Global skillsScope, profile, delivery, workflows, defaultStore | Already integrated | Inspect installation defaults and resolution. A machine fallback cannot override verified project custody. |
| Global openers and external role worksetRoots | Integrated in this change | Keep approved root identities and opener pins separate from a personal workset. Stop on mismatched checkout or store. |
| Global featureFlags, telemetry.enabled/anonymousId/noticeSeen, completionTipSeen, standaloneTipSeen | Deferred | Private preferences and identifiers have no readiness role. Do not copy or change them. |

A future managed-workset brief would need explicit member consent, canonical path and alias tests, separate store proof, redacted output and reversible opener lifecycle before any automation. Personal worksets cannot replace Driver-only Git and task ownership.

### Delivery and verification

Ship Supervisor 1.20.0, wiki skill and CLI 1.25.0 and delivery-operations 1.32.0 together. Keep core-only catalogs isolated. Synchronize scaffold, package fixtures, release notes, onboarding and the existing 21 documentation pages. Exercise offline fake Windows shims, POSIX links, standalone metadata, unsupported commands, spoofed versions, higher pins, drift and conflicting roots. Assert no network, writes or opener launches by default and prove healthy projects remain eligible. Run the proposal gates in order.

## Risks / Trade-offs

Strict checks can hold a wave on stale or ambiguous evidence. Provide a local diagnosis and recheck after operator remediation. Keep the projected supervision and integration specs within 34,000 and 34,500 bytes respectively and leave delivery-wiki unchanged. Preserve README, skill, script and package limits. Roll back the coordinated repository edits together without modifying host installations. Stop at the earlier of grant expiry or the active budget and retain any tighter review limits.
