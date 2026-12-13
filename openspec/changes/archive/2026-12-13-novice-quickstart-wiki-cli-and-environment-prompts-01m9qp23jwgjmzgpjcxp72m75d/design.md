---
metadata_version: 1
artifact: design
change: novice-quickstart-wiki-cli-and-environment-prompts-01m9qp23jwgjmzgpjcxp72m75d
---

## Context

The source guides and the published site serve the same beginner. A global binary, an npm invocation and a vault script have different prerequisites. The private vault mapping is distinct from the product pointer.

## Goals / Non-Goals

Teach a reproducible path and its write boundaries. Keep the existing 21 pages and parser conventions. Exclude runtime, renderer, README, skills, site tests, real credentials and personal paths.

## Decisions

Use a chronological Mermaid flow and directory-specific steps in the quickstart. Link from installation and getting started. Prefer npx for the distribution and the checked-in script inside an initialized vault. Show synthetic frontmatter against the vault template. Separate discovery from installation and live qualification, including Windows Core. Require read-only inspection, preview, ignore and index checks and specific consent for writes.

Limit edits to docs-lab/start/{environment-preparation,installation,quickstart}.md, docs-lab/customize/{project-config,reviewer-and-worker-backends}.md, docs-lab/multi-repo/{delivery-wiki-and-skills,zero-footprint-fork-contributions}.md, docs-lab/reference/cli.md, docs/{getting-started,delivery-operations,openspec-installation}.md and tests/documentation.test.mjs plus this native change.

Keep this change file-disjoint from render-docs-mermaid-diagrams-01m9qp23br1p8bwn0cvb74yrnf. That Driver owns scripts/build-docs-site.mjs, scripts/render-mermaid.mjs and tests/docs-site.mjs.

## Risks / Trade-offs

Examples can drift from shipped flags or confuse folder names with commands. Compare with packaged templates and help, scan command fences in both trees and test chronology, paths, prompts and links. Keep existing site assertions. Stop on scope drift, missing approval, unsafe changes or grant expiry.

## Verification

Run node --test on tests/{documentation,claude-packaging,well-known-skills,check-candidate}.test.mjs, npm run build, openspec validate --all --strict, npm run validate:openspec -- --require-issue and the candidate check against origin/main with zero failures, warnings or headroom alerts. Local work is bounded by 90 minutes and 2026-12-13T13:34:26Z, whichever comes first. Independent candidate review and protected finish remain with the Supervisor.
