---
metadata_version: 1
artifact: design
change: session-rotation-and-delivery-test-split-01marv2n5vyxz97b9ey3z1mecp
---

## Context

The CLI combines session checks and wave planning with terminal discovery, launch verification and cleanup. Scaffold copies scriptNames and hashes runtimeNames. Ownership parsing matches exact historical inventories. Adding a file to only one list can break either a fresh vault or an upgrade.

## Goals / Non-Goals

Deliver one reviewable, behavior-preserving split. Keep each rotation module below 46,000 UTF-8 bytes and 900 lines with zero headroomAlerts, and each resulting suite below 131,072 bytes with room for growth. Preserve all limits and readable two-space script formatting. Leave unrelated suites, current specs, historical records and installed profiles untouched.

## Decisions

### Keep orchestration at the public entry point

Under `skills/delivery-operations/wiki-delivery-sync/scripts/`, retain session checks, launch policy, wave and repository guards, sequencing, CLI parsing and output in `session-rotation.mjs`. Move the contiguous adapter functions from path normalization through Orca screen parsing, including Core attachment, identity, conflict, startup and cleanup, into `session-rotation-adapters.mjs`. Move adapter constants with their users. Pass shared dependencies explicitly or import them from the sibling and re-export existing public bindings such as closeStaleSupervisorPanes. Keep one definition of agent policy and failure results. The sibling must never import the CLI or run it on import.

Preserve exported names, defaults, arguments, diagnostics, JSON fields, exit codes, runner injection and dry runs. Verify Core version, caller, directory and space, direct agent identity and timely active-turn proof before retirement. Preserve pause, deadline and connection checks, conflict reconciliation and predecessor retention on uncertainty. Keep standalone Herdr and Orca verification and stale-pane filters, excluding current, successor and unrelated handles. Exercise these paths with synthetic runners including malformed responses and timeouts.

### Extend ownership without reinterpreting earlier manifests

In `wiki-runtime.mjs` retain the complete 1.39.0 runtimeNames as a distinct accepted generation and extend the current inventory and scriptNames with the adapter. Keep older generations exact. Exercise `scaffold.mjs` preview, confirmed upgrade, hash recording, repeat operation and rollback. Refuse partial inventories, unexpected occupants and modified owned files without overwriting local data. Load the entry point from isolated built skill, plugin, CLI and starter copies to catch accidental source-tree dependencies.

### Split at fixture boundaries

Keep starter, registration, upgrade, Windows Core and rotation checks in `tests/delivery-operations.test.mjs`, including the sole workflows side-effect import. Move heartbeat and portfolio cases to `tests/delivery-operations-portfolio.test.mjs` and host probes to `tests/delivery-operations-env-probe.test.mjs`. These groups account for roughly 75 KB together. Keep the starter case that also uses portfolioFixture working by sharing that helper via `tests/delivery-operations-wave-train.mjs` alongside offlineOpenSpec. Keep helper imports free of registration side effects and update runtime expectations there. Never import another test entry point. File boundaries may adapt within the approved split pattern to preserve fixture isolation and margin.

Register new suites in `tests/test-shards.mjs` and reconcile fixture counts, ownership and weights in `tests/fixture-shards.json`, `scripts/shard-weights.json`, `scripts/test-shard.mjs` and `scripts/fixture-duration-parity.mjs`. Update `tests/test-shard.test.mjs` where its inventory requires it. Redistribute existing work using fixture measurements, preserving platform constraints and accounting for each fixture once. Compare baseline and candidate test names including nested cases, assertion bodies, skips and aggregate V8 line, branch and function coverage on comparable runners. Check disjoint complete selection on both native matrices and parity with unsharded discovery. No new skips, disabled checks or timing claims.

### Synchronize the two approved inventory companions

In `tests/workflow-hardening.test.mjs`, keep the delivery operations filename filter and `assert.deepEqual` intact. Insert `delivery-operations-env-probe.test.mjs` and `delivery-operations-portfolio.test.mjs` in that order between the briefs and supervisor entries. The expected array must list all five suites explicitly, including the original entry point last. Missing, extra or duplicate suites must still fail.

Register both new suites with four workers each in `tests/test-shards.mjs` and `expectedWorkerCounts` in `scripts/fixture-duration-parity.mjs`. Supply four estimates per suite in `tests/fixture-shards.json` and enforce those counts in `tests/test-shard.test.mjs`. Add both filenames to the synthetic `fourWorkerSuites` list in the “accepts enforced suites” test in `tests/check-candidate.test.mjs` so its scratch repository includes both sources and worker arrays. Preserve the negative parity checks and verify this companion stays below 131,072 bytes.

### Keep distribution changes mechanical

Apply the proposal versions to the wiki SKILL.md, scaffold skillVersion, packages/delivery-wiki-cli/package.json and .claude-plugin/marketplace.json. Reconcile affected pins, inventories and ownership in README.md, CHANGELOG.md, AGENTS.md, skills/delivery-operations/AGENTS.md and docs/{environment-preparation,claude-installation,delivery-operations,openspec-workflow}.md. Cover these with tests/{claude-packaging,well-known-skills,wiki-bootstrap-installers,release-notes,documentation}.test.mjs. Use portable synthetic examples only.

## Risks / Trade-offs

- A forwarding test entry could double-register cases. Independent discovery plus per-platform fixture comparisons exposes duplicates and omissions.
- Relaxing ownership matching would accept unknown vaults. Pin the previous complete set and test both recognized and rejected upgrades.
- Shared version pins may move in Wave 15. Preserve the sibling's exclusive reviewer and Supervisor packages and review-candidate and review-direct-runtime tests. Reconcile companion collisions at authorized finish and revalidate. Stop for scope or authority drift.

## Verification and rollback

After approval and a bounded execution grant, run affected shard and distribution checks in isolated fixtures. Before candidate readiness, require the full unsharded `npm test` on Linux and confirm that the workflow inventory and candidate parity tests both execute. Also require `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue` and `npm run check:candidate -- --base origin/main --json`.

Measure file sizes and line counts, check projected delivery-wiki size against repository limits and confirm offline review preparation admits the split suites without blocked-whole-file-cap. Retain gate and coverage evidence. A failed gate holds the candidate. Keep runtime, manifests, versions and shard registrations together for rollback and test failure recovery in disposable vaults.
