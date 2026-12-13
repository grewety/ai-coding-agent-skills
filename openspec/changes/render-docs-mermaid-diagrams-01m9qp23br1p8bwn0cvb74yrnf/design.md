---
metadata_version: 1
artifact: design
change: render-docs-mermaid-diagrams-01m9qp23br1p8bwn0cvb74yrnf
---

# Design

## Context

The site builder already identifies Mermaid fences. Only HTML rendering needs to change. The overview includes a return edge, and the wider documentation corpus includes chained statements, cross-group links, long labels and sequence exchanges.

## Goal Contract

Deliver static, readable, accessible diagrams in the three implementation files named in the proposal. The only other writable repository paths are this change's native artifacts. Replace the legacy preformatted diagram assertion. Preserve the existing strict CSP, local assets, raw Markdown bytes, ordinary code rendering, parity checks and reproducible builds. Add no dependencies, client execution, inline styling or new test entry points.

## Decisions

- Parse the supported grammar in pure Node and reject unconsumed syntax with a source location. Escape text at SVG serialization and generate page-unique marker identifiers independently of user labels. Interpret line breaks without inserting HTML.
- Measure multiline labels before positioning shapes. Reserve space for group titles, annotations and return routes outside intervening nodes. Orient flow ranks according to the header. Allocate sequence columns for participants and rows for messages and notes in source order. Keep layout choices adaptable within the non-overlap and direction requirements.
- Emit a titled SVG in a figure with a viewBox and responsive theme classes in the existing stylesheet. A remote renderer would expose source and add network variability. A browser library would add runtime dependencies.
- Exercise all fences under `docs-lab/` and `docs/` plus synthetic variants, invalid statements and hostile text. Check actual built HTML, raw bytes and repeated build hashes. A limited parser can reject new Mermaid features, so diagnostics must identify the offending input.

## Verification and authority

The Driver freezes the plan after strict and issue validation. Stop for Supervisor charter-v1 acceptance and approve-and-run before source work. Local work is bounded by the phase grant of 90 minutes at most and its earlier cutoff of 2026-12-13T13:34:26Z. Stop on scope drift, expired authority or unresolved gate failures. No paid launches, independent review, push, PR, integration or archive by the Driver.

Run these gates before the local candidate commit. Require clean candidate results including zero warnings and headroom alerts.

```sh
node --test tests/documentation.test.mjs tests/claude-packaging.test.mjs tests/pages-parity.test.mjs tests/check-candidate.test.mjs
npm run build
openspec validate --all --strict
npm run validate:openspec -- --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```

The Supervisor owns independent candidate review and subsequent publication decisions.
