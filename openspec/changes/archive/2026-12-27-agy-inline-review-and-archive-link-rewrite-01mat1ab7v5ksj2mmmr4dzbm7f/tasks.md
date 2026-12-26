---
metadata_version: 1
artifact: tasks
change: agy-inline-review-and-archive-link-rewrite-01mat1ab7v5ksj2mmmr4dzbm7f
---

# Tasks

## 1. Review and shipment behavior

- [x] 1.1 Document Stage 2 `agy` inline patch and Stage 1 findings, records-root denial, read-only settings, ineffective plan mode with slash commands disabled and the size-aware incomplete-review fallback in `cli-efficiency.md`. Add nested `await t.test(...)` coverage in `tests/delivery-operations-supervisor.test.mjs` preserving all headings, MiniMax, Codex, Claude and Grok guidance and model, path and email restrictions.
- [x] 1.2 Deliver archive-aware `brief-ship` planning, preview and live validation in `wiki-briefs.mjs` and `wiki-markdown.mjs` and explain recovery in `references/closeout.md`. Prove the delta scenarios, mixed links, preview parity, custody, conflicts and rollback with nested `await t.test(...)` cases in `tests/delivery-operations-briefs.test.mjs`, using `tests/delivery-operations-workflows.mjs` for shared fixture support if needed. Keep top-level fixtures, durations and shards unchanged.

## 2. Distribution and local verification

- [x] 2.1 Align both skill manifests (Supervisor 1.31.2 → 1.31.3, wiki 1.39.5 → 1.39.6), wiki scaffold and CLI package (1.39.6), marketplace bundle (1.49.4 → 1.49.5), changelog, README, environment preparation, Claude installation, delivery operations and OpenSpec workflow guides. Synchronize affected packaging, well-known skills, bootstrap, delivery operations, environment probe, portfolio, wave train, release notes and documentation assertions within the approved companions.
- [x] 2.2 Verify the affected suites and distribution with `npm run build`, `openspec validate --all --strict`, `npm run validate:openspec -- --require-issue` and `npm run check:candidate -- --base origin/main --json`. Retain local evidence and report pending independent review, integration and publication separately. After merge and publication, the Supervisor owns notifying the `keyboard-delivery-wiki` Supervisor that adopters need to update `wiki-delivery-sync` to 1.39.6.
