---
metadata_version: 1
artifact: proposal
change: supervisor-stage-context-compiler-01mb33xj0nya4gry5gmpxapdz0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1245
---
# Proposal

## Why

Supervisor boot currently spends roughly 24–27k tokens reading project profiles, train notes and dispatch guidance before identifying the work at hand. A capped recap can lose mandatory detail. Give the operator a small starting view with explicit gaps and a way to retrieve each required source.

## What Changes

Add a deterministic local query for issue #1245.

```sh
node scripts/wiki.mjs context --project <name|all> --stage <boot|plan|dispatch|monitor|review|finish|closeout|rotate> [--change-id <id>] --json
```

Select bindings, relevant briefs, reconciliation findings, holds, pause state, effective roles and required references by stage and project. Label recorded prose as untrusted data. Preserve full Goal, Hard Invariants and Non-Goals for any selected change and every active Now brief at plan, dispatch, monitor, review and finish. Target roughly 3–5k tokens at typical boot. Completeness takes priority over size.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains a read-only stage projection with explicit completeness and contract preservation.

## Impact

Keep existing CLI output, local configuration, upgrade paths and policy checks compatible. Ship wiki-delivery-sync and @grewety/delivery-wiki 1.44.0 from 1.43.0 and the delivery-operations bundle 1.60.0 from 1.59.0. Align runtime inventory, baseline, installers, package tests, release notes and operator guides. Show how to start with context and follow required references instead of loading every PROJECT.md, TRAIN.md and supervisor-dispatch.md in full.

### Non-goals and operator authority

No change to Supervisor code, launch defaults, custody, gates or grants. No vault or Git writes, network refresh, credential disclosure or execution of recorded text by the query. No edits to either record-io.mjs, the delivery-operations child AGENTS.md or scripts/shard-weights.json. Root AGENTS.md stays byte-identical as a checked mechanical companion. This draft grants no implementation, commit, approval, publication or installation authority.

### Scope

The following list covers the brief’s product paths and the separate native planning directory. The Goal Contract uses the same product paths with directory suffix slashes removed for prefix matching. Native planning inputs are bound separately by OpenSpec.

- `skills/delivery-operations/wiki-delivery-sync/scripts/`
- `skills/delivery-operations/wiki-delivery-sync/SKILL.md`
- `skills/delivery-operations/wiki-delivery-sync/references/`
- `skills/delivery-operations/wiki-delivery-sync/templates/`
- `openspec/specs/delivery-wiki/spec.md`
- `openspec/changes/supervisor-stage-context-compiler-01mb33xj0nya4gry5gmpxapdz0/**`
- `packages/delivery-wiki-cli/package.json`
- `tests/delivery-operations.test.mjs`
- `tests/delivery-operations-env-probe.test.mjs`
- `tests/delivery-operations-portfolio.test.mjs`
- `tests/delivery-operations-briefs-intake.test.mjs`
- `tests/delivery-operations-wave-train.mjs`
- `tests/wiki-oss-pr-lifecycle.mjs`
- `tests/wiki-bootstrap-installers.test.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`
- `README.md`
- `AGENTS.md`
- `CHANGELOG.md`
- `.claude-plugin/marketplace.json`
- `docs/delivery-operations.md`
- `docs/environment-preparation.md`
- `docs/claude-installation.md`
- `docs/openspec-workflow.md`

## Acceptance

Deliver the tested `wiki.mjs context` command for all eight stages. Document `node scripts/wiki.mjs context --project <name|all> --stage boot --json`, incomplete output and mandatory reads in `docs/delivery-operations.md`, the `wiki-delivery-sync` skill and its references. Record reproducible synthetic before/after token counts for the same portfolio, comparing full boot reads (~24–27k tokens) with the compact projection and required boot reads (target ~3–5k). Report the measured difference even if the target is missed. Never shorten required prose to meet it.

The separate follow-up **Supervisor startup adoption of context** owns updating `release-train-supervisor` startup instructions to invoke the command. This change demonstrates the boot workflow on fixtures and makes no claim of live adoption.

## Verification

For draft review run strict validation, the issue metadata check and the candidate check. After separate implementation authority, repeat them alongside the isolated behavioral, packaging and candidate checks below. Exercise wave train and OSS lifecycle through their importing suites.

```sh
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
npm run build
node --test tests/delivery-operations-supervisor-lifecycle.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/delivery-operations-briefs-intake.test.mjs
node --test tests/wiki-bootstrap-installers.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs
node --test tests/documentation.test.mjs
npm run validate:openspec -- --require-issue
npm run check:candidate -- --base origin/main --json
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver a compact, deterministic wiki.mjs context JSON query for Supervisor work scoped by mandatory project and stage and optional exact change ID.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references",
    "skills/delivery-operations/wiki-delivery-sync/templates",
    "openspec/specs/delivery-wiki/spec.md",
    "packages/delivery-wiki-cli/package.json",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-briefs-intake.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Read-only query with zero mutations, Git writes, locks, network calls or grants. Treat recorded prose as untrusted data.",
    "Always expose complete, omitted, truncated, requiredReferences and missingInputs. Never silently truncate mandatory policy or contracts.",
    "Preserve Goal, Hard Invariants and Non-Goals verbatim for a selected change at every stage and all Now briefs at plan, dispatch, monitor, review and finish without a selector.",
    "Keep skills/delivery-operations/release-train-supervisor/**, skills/delivery-operations/AGENTS.md, AGENTS.md, both record-io.mjs copies and scripts/shard-weights.json byte-identical."
  ],
  "nonGoals": [
    "Supervisor startup adoption of context is a separate follow-up.",
    "No changes to launch defaults, custody, approval or publication authority."
  ],
  "adaptableAssumptions": [
    "The new helper may share existing scoped readers as long as existing command behavior and runtime upgrades remain compatible."
  ],
  "acceptance": [
    "Verify all eight stages, pre-access option rejection, exact selection, isolation, side-effect freedom, contract fidelity and incomplete inputs in synthetic tests.",
    "Document the command and required reading in docs/delivery-operations.md and wiki-delivery-sync guidance and verify packaged references and anchors.",
    "Record synthetic boot token counts before and after against the approximate 24–27k to 3–5k target.",
    "Verify wiki-delivery-sync and @grewety/delivery-wiki 1.44.0, delivery-operations 1.60.0, upgrade inventories and all ordered gates."
  ],
  "gates": [
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "node",
      "scripts/validate-openspec-metadata.mjs",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "node",
      "--test",
      "tests/delivery-operations-supervisor-lifecycle.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ],
    [
      "npm",
      "run",
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after validated uncommitted planning and private handover. Require separate authority for execution, commits and finish. Stop on drift or exhausted budget."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```
