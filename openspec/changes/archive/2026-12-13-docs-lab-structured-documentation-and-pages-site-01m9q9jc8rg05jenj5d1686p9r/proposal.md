---
metadata_version: 1
artifact: proposal
change: docs-lab-structured-documentation-and-pages-site-01m9q9jc8rg05jenj5d1686p9r
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/907
---

## Why

Readers currently have to assemble setup, delivery and multi-repository instructions from separate operational documents. A contributor working on a foreign fork needs to know where planning files belong before running any setup command.

## What Changes

Add a task-oriented documentation tree, a static renderer in the distribution build and verification of source links, output safety and published parity. Keep existing documents and package interfaces intact. The Supervisor owns independent review and any subsequent publication through the existing Pages workflow.

## Capabilities

### Modified Capabilities

- delivery-preflight-and-parity — include documentation in distribution and parity checks.

## Impact

Only the listed sources and native planning artifacts change. No new runtime service, client installation, package changes or deployment permissions are needed.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Create a clear, human-first `docs-lab/` documentation architecture modeled on `Fission-AI/OpenSpec/tree/main/docs-lab`—covering environment preparation, per-agent setup, and practical usage of all 9 skills across the 4 bundles—and publish it as a fast, navigable static documentation site on GitHub Pages (`https://grewety.github.io/ai-coding-agent-skills/`) alongside the existing `.well-known/skills` and download endpoints.",
  "scope": [
    "docs-lab/README.md",
    "docs-lab/message-map.md",
    "docs-lab/start/overview.md",
    "docs-lab/start/installation.md",
    "docs-lab/start/environment-preparation.md",
    "docs-lab/start/quickstart.md",
    "docs-lab/guides/planning-and-delivery.md",
    "docs-lab/guides/independent-review.md",
    "docs-lab/guides/tdd-and-executable-specs.md",
    "docs-lab/guides/release-train-supervision.md",
    "docs-lab/customize/project-config.md",
    "docs-lab/customize/reviewer-and-worker-backends.md",
    "docs-lab/multi-repo/delivery-wiki-and-skills.md",
    "docs-lab/multi-repo/zero-footprint-fork-contributions.md",
    "docs-lab/multi-repo/stores-and-pointers.md",
    "docs-lab/reference/skills.md",
    "docs-lab/reference/cli.md",
    "docs-lab/reference/supported-tools.md",
    "docs-lab/reference/glossary.md",
    "docs-lab/help/faq.md",
    "docs-lab/help/troubleshooting.md",
    "scripts/build-docs-site.mjs",
    "scripts/build-distribution.mjs",
    "scripts/verify-pages-parity.mjs",
    "CHANGELOG.md",
    "README.md",
    "tests/docs-site.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Preserve every existing `.well-known/skills`, `downloads/*.zip`, `install.sh`, `install.ps1`, `checksums.json`, and `SHA256SUMS.txt` path and checksum contract on GitHub Pages.",
    "Zero external runtime script execution or unpinned third-party CDN scripts in generated HTML (strict CSP-safe static output).",
    "Local work only. Preserve skills and existing docs. No shell heredocs or ad hoc recursive removal."
  ],
  "nonGoals": [
    "Deleting existing `docs/*.md` files before `README.md` cutover (kept intact so existing external links never 404).",
    "Independent review and remote delivery belong to the Supervisor."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "All 21 pages have an owner, valid links and headings, and cover the nine skills, four bundles, host setup, supervision and three store topologies.",
    "Repeated builds emit identical accessible HTML, raw Markdown, local assets and an indexed llms.txt under the project URL.",
    "Unsafe input stays inert, symlinks fail closed and docs-free fixtures still build. Existing distribution artifacts retain byte parity.",
    "Parity detects missing or changed documentation. Scoped tests and validation pass with no candidate failures, warnings or headroom alerts."
  ],
  "gates": [
    [
      "node",
      "scripts/test-shard.mjs",
      "--files",
      "tests/test-shard.test.mjs,tests/documentation.test.mjs,tests/claude-packaging.test.mjs,tests/well-known-skills.test.mjs,tests/pages-parity.test.mjs,tests/check-candidate.test.mjs"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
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
      "build"
    ],
    [
      "node",
      "scripts/check-candidate.mjs",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop at local candidate handoff, material drift, failed authority or budget exhaustion. No publication."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```
