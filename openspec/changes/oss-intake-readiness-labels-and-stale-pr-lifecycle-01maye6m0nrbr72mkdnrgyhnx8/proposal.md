---
metadata_version: 1
artifact: proposal
change: oss-intake-readiness-labels-and-stale-pr-lifecycle-01maye6m0nrbr72mkdnrgyhnx8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1168
---

# OSS intake readiness and stale PR lifecycle

## Why

External contribution intake needs authenticated readiness, bounded automated re-review, and a predictable author-driven requested-changes lifecycle without trusting contributor-controlled text or allowing automated closure without a verified warning.

## What Changes

- Verify configured readiness label events against pinned numeric approver identities, hold on conflicts or missing evidence, and limit spec-only readiness to shaping. Preserve existing source digest and approver checks for implementation.
- Count verified automated re-review triggers per external PR, escalating at a positive configurable cap, default three.
- Add a stateless, dry-run-by-default evaluator for external PRs with active changes requested, using author activity and trusted warning markers for 7/10/14-day decisions.
- Deliver pure exported evaluators in `wiki-oss-pr-lifecycle.mjs`, re-exported by `wiki-contribution-intake.mjs`, and a standalone read-only `node scripts/wiki-oss-pr-lifecycle.mjs` CLI. Existing unconfigured projects retain 100% unchanged `wiki-issue-intake.mjs` admission outcomes. Configure `readinessLabels` as non-empty unique consistently normalized strings (defaults: `specOnly: ready-to-spec`, `implement: ready-to-implement`, `needsMocks: needs-mocks`, `reservedInternal: reserved-internal`), `reReviewCap` as a positive integer (default 3), human `trustedApprovers` parsed via unchanged `parseTrustedApprovers({ trusted_approvers: config.trustedApprovers })` for readiness labels (and default human trigger actors), and optional `trustedTriggerActors` (defaulting to `trustedApprovers`) plus `trustedLifecycleActors` parsed by a strict actor-map parser inside `wiki-oss-pr-lifecycle.mjs` accepting `<login>:<positive-safe-integer-ID>` with an optional exact `[bot]` suffix, matching both login and numeric ID and failing closed on malformed, duplicate, conflicting, non-positive or unsafe entries.
- Register the helper in managed runtime upgrades; document synthetic least-privilege automation and cover behavior with deterministic offline fixtures. Synchronize affected package versions and distribution guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. The brief selects `scope_specs: none` and `skip_specs: true`; prescribed methods and staged authority require Task-Guided execution.

## Impact

Prospective exact `scope_paths` (mechanical companions only when affected):

- `openspec/changes/oss-intake-readiness-labels-and-stale-pr-lifecycle-01maye6m0nrbr72mkdnrgyhnx8/**`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-oss-pr-lifecycle.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/scaffold-paths.mjs`
- `skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs`
- `skills/delivery-operations/wiki-delivery-sync/SKILL.md`
- `skills/delivery-operations/wiki-delivery-sync/references/oss-pr-lifecycle.md`
- `skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md`
- `skills/delivery-operations/AGENTS.md`
- `packages/delivery-wiki-cli/package.json`
- `.claude-plugin/marketplace.json`
- `CHANGELOG.md`
- `README.md`
- `docs/claude-installation.md`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/openspec-workflow.md`
- `tests/wiki-oss-pr-lifecycle.mjs`
- `tests/delivery-operations-briefs-intake.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/wiki-bootstrap-installers.test.mjs`
- `tests/delivery-operations.test.mjs`
- `tests/delivery-operations-env-probe.test.mjs`
- `tests/delivery-operations-portfolio.test.mjs`
- `tests/delivery-operations-wave-train.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`

Do not change `release-train-supervisor/**`, `autonomous-implementation-review/**`, or `openspec-delivery/**`. In `tests/delivery-operations-wave-train.mjs` change only the relevant version literal and runtime ownership tests; never change #1167's `checkStore` tests. Keep `wiki.mjs`, `wiki-help.mjs` and `lib.mjs` `wikiSubcommands` untouched. Do not add a top-level test entry or new `fixtureTest`; preserve shard and duration inventories. Verify version occurrences by `git grep`, distinguishing unrelated versions and immutable historical records.

Phase 1 permits only uncommitted drafts in this change directory. Later implementation requires accepted charter review, exact frozen-plan approval and a separate bounded grant. Protected finish and external actions require separate authority. Stop on material drift, missing custody, ambiguous authority or exhausted budget. Standing brief-seal ceilings are `maxMinutes: 120`, `maxReviews: 12`, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds, subject to tighter remaining limits.

## Review charter

```json
{
  "charter": {
    "clauses": ["Authenticated readiness and bounded re-review", "Author-driven stateless lifecycle and authenticated warning", "Managed runtime compatibility and size headroom", "Offline fixtures and distribution synchronization"],
    "boundaries": ["Read-only sandbox cannot execute shell commands or rehash external files", "Phase 1 planning only; implementation and protected actions require separate authority."],
    "tasks": ["1.1", "1.2", "1.3", "2.1"],
    "gates": ["node --test tests/delivery-operations-briefs-intake.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs tests/test-shard.test.mjs tests/delivery-operations-supervisor.test.mjs tests/delivery-operations-briefs.test.mjs", "node scripts/build-distribution.mjs", "openspec validate --all --strict", "node scripts/validate-openspec-metadata.mjs --require-issue", "node scripts/check-candidate.mjs --base origin/main --json"]
  }
}
```

## Verification

```sh
node --test tests/delivery-operations-briefs-intake.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/skills.test.mjs tests/check-candidate.test.mjs tests/test-shard.test.mjs tests/delivery-operations-supervisor.test.mjs tests/delivery-operations-briefs.test.mjs
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```

Acceptance requires exactly 84 `tests/*.test.mjs` files and unchanged `tests/fixture-shards.json` and `tests/fixture-durations.json`.
