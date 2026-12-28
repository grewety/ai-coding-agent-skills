---
metadata_version: 1
artifact: tasks
change: skill-specialization-and-merge-risk-rubric-01maye6m0nmmpnn0pd4enkzgjw
---

# Tasks

## 1. Specialization

- [x] 1.1 Implement the bounded offline specialization validator and preflight integration, with isolated valid, malformed, forbidden-section, traversal and symlink tests and absent-opt-in compatibility assertions in `tests/openspec-specialization.mjs` imported by `tests/openspec-delivery.test.mjs`; run `node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs`.
- [x] 1.2 Document the frontmatter contract, confinement, limits and no-authority boundary in `SKILL.md` and `references/delivery-policy.md`; verify examples against validator fixtures with `node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs`.

## 2. Merge-risk

- [x] 2.1 Implement the offline weighted evaluator and additive finish-readiness/protected-finish integration without changing existing decisions. Export a pure `mergeRiskTier(weightedAverage)` helper and test exact boundaries `1.499` → low, `1.5` → medium, `2.249` → medium and `2.25` → high; test the nearest reachable integer-score weighted sums through `assessMergeRisk`: `11.0 / 7.5` (`1.4667` → low), `11.5 / 7.5` (`1.5333` → medium), `16.5 / 7.5` (`2.20` → medium) and `17.0 / 7.5` (`2.2667` → high). Run `node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs tests/protected-finish.test.mjs`.
- [x] 2.2 Document the advisory output and evidence limits in `SKILL.md`, `references/delivery-policy.md` and `references/integration.md`; verify the PR summary contains readable reasons and no arithmetic clutter with `node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs tests/protected-finish.test.mjs`.

## 3. Distribution and companions

- [x] 3.1 Bump canonical skill and all harness manifests from 1.30.0 to 1.31.0: `plugin.json`, `.codex-plugin/plugin.json`, `.cursor-plugin/plugin.json`, `.cursor-plugin/marketplace.json`, `.agents/plugins/marketplace.json` and `.claude-plugin/marketplace.json`. Synchronize `CHANGELOG.md`, `README.md`, `AGENTS.md`, `skills/software-development/AGENTS.md`, `docs/claude-installation.md`, `docs/environment-preparation.md`, `docs/openspec-installation.md`, `docs/openspec-operator-runbook.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`, `tests/documentation.test.mjs` and `tests/release-notes.test.mjs` as applicable. Update release-note expectations to `openspec-delivery | 1\.31\.0 | 49` and `openspec-development | 1\.31\.0 | 4`; leave the independent `v1.30.0` previous-installer fixture unchanged. Verify exact occurrences, complete file inventory, unchanged shared scripts and README below 15,200 bytes. Run `node --test tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/release-notes.test.mjs`.
- [x] 3.2 Run `node --test tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/release-notes.test.mjs`; verify script byte/line limits, 60-file package limit and pinned top-level test inventory.

## 4. Integration verification

- [x] 4.1 Run `node --test tests/openspec-delivery.test.mjs tests/delivery-preflight.test.mjs tests/protected-finish.test.mjs tests/openspec-policy.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/documentation.test.mjs tests/release-notes.test.mjs tests/check-candidate.test.mjs`, `node scripts/build-distribution.mjs`, `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue`, and `node scripts/check-candidate.mjs --base origin/main --json`; resolve failures within the authorized scope and retain exact-candidate evidence.
