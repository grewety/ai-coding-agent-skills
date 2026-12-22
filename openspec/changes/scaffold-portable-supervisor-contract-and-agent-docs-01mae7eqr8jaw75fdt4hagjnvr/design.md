---
metadata_version: 1
artifact: design
change: scaffold-portable-supervisor-contract-and-agent-docs-01mae7eqr8jaw75fdt4hagjnvr
---

## Context

The wiki CLI already builds a numbered card from ranked Next briefs. Pair comparisons check source hashes, but the card asks the operator to check active Now work. The starter generator in wiki-help.mjs supplies AGENTS.md and an adapter index. The scaffold records baseline provenance separately from the runtime ownership manifest. Adding starter pages to runtime ownership would expose user edits to replacement.

## Goals / Non-Goals

Give a fresh Supervisor a short path from vault entry to the relevant protocol. Let operators paste an advisory request without transcribing IDs. Preserve the existing card, empty and sequential outcomes, help, JSON fields, handover and rotation behavior. Leave live dispatch, qualification, project policy and grants unchanged.

## Decisions

### One protocol and two reading paths

Link a packaged dispatch reference from release-train-supervisor. Include parallel and sequential request templates, phase and worktree binding, delivery readback, reactive monitoring and recovery, escalation by numbered Decision Card and custody until verified settlement. Delegate transport details to existing qualified adapter guides. A full copy in the vault would require synchronized edits on every upgrade.

In starterDocuments(), route agents by task in AGENTS.md. Keep existing privacy, authority, memory and task guidance. Under runbooks/ put shared handoff fields and stop conditions in agent-dispatch-contract.md, a skill pointer and empty `## Local Overrides` section in supervisor-dispatch.md, and a short pitfalls.md starter. Overrides cannot expand authority. Link human explanations under concepts/ from the README and index so routine agent boot skips them. Keep relative links valid in CLI, npm and ZIP output. Exclude machine paths, usernames, repository names, model slugs and project-specific parallel_companions from reusable examples.

Keep the boot table and relative link to `runbooks/agent-dispatch-contract.md` in sync across starterDocuments() and `skills/delivery-operations/wiki-delivery-sync/templates/vault-agents.md`. Update the template adaptation instructions in `docs/delivery-operations.md`. For an older vault, preview the missing runbooks alongside the table and obtain consent before adding either. Preserve existing instructions and test that links resolve in both creation paths.

In `tests/wiki-bootstrap-installers.test.mjs`, measure complete generated files including line endings as UTF-8 bytes for fresh CLI, npm and ZIP vaults. Assert AGENTS.md stays at or below 2,048 bytes, runbooks/agent-dispatch-contract.md at or below 2,048 and runbooks/supervisor-dispatch.md at or below 1,024. The current 776-byte entry leaves room for routing while the smaller Supervisor page keeps protocol details in the skill. These limits apply to generated starters only.

Use installer and documentation tests to scan starter templates, all generated starter files and `skills/delivery-operations/release-train-supervisor/references/dispatch.md` for machine-local paths, usernames, personal model pins and repo-specific parallel_companions. Assert zero matches. Include synthetic failing examples for each category and distinguish generic field names from pinned values.

### Render the checked selection

Use the wiki.mjs command route and wiki-wave.mjs planner. Keep ranking and exclusions intact. Build the pasteable portion from validated project and full change IDs in the recommendation, never filenames, note bodies, free text or example placeholders. Reuse overlap-check semantics and companion rules for selected pairs and each candidate against every same-project active Now Driver. Recheck source identity and hashes. A sequential option names just one eligible brief and still checks active work. A conflicting pair may yield a safe solo choice. An incomplete, changed, blocked or unverifiable choice gets diagnostics only. Apply the same rule to the top-single alternative.

Render once for plain text and JSON prompt. Direct the Supervisor to the local runbook if safely available, otherwise to release-train-supervisor by skill name. Do not interpolate local content or follow links. If the skill cannot be resolved, stop for setup. Require fresh evidence, overlap, dependency and custody checks, explicit confirmation and applicable phase grants before launch. The paste itself authorizes no side effects.

### Keep starter documents user-owned

In “Upgrade a customized vault” in `skills/delivery-operations/wiki-delivery-sync/references/bootstrap-and-migration.md`, replace the default manual merge instructions with previewed `upgrade --replace-runtime`. Treat scripts/, both hooks and scripts/runtime-manifest.json as one managed inventory. Never instruct users to copy or merge them by hand. Preserve customized runtime bytes on conflict and stop for reconciliation. Test that the guide requires a fresh replacement preview and confirmation and offers no manual runtime port.

Document the 1.8.0 to 1.32.0+ path using the selected updated CLI. Inspect doctor and ordinary upgrade preview first. For managed replacement run `upgrade --root <vault> --replace-runtime --dry-run`, review the diff and use `upgrade --root <vault> --replace-runtime --preview-id <id> --confirm` only with matching approval. Reconcile conflicts and preview again on drift. Legacy baseline establishment and adoption retain separate previews and consent. Compare new starter pages separately and merge desired documentation under user control. Verify doctor, strict wiki checks and a read-only plan afterwards.

## Risks / Trade-offs

Additional comparisons cost local reads. Limit them to proposed options and relevant active work. Use synthetic fixtures for safe pairs, companion rules, blocked or changed inputs, empty lanes, unsafe paths, absent runbooks and text/JSON parity. Test fresh ZIP/npm output and legacy upgrades with edited overrides, concepts and stale previews. Verify default upgrade and explicit replacement preserve user bytes and historical inventories.

Synchronize both skills, scaffold and npm pins, optional marketplace bundle, contributor guidance, installation docs and release notes. Keep the wiki within 42 files by using existing modules. Check packaged bytes and root guidance. Require projected delivery-wiki at or below 36,000 bytes and release-train-supervision at or below 34,000 bytes with zero headroom alerts. The deltas shorten related scenarios to fit both caps while retaining existing obligations. Revert local source changes on regression before release. No live migration is part of this plan.
