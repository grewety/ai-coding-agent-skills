---
metadata_version: 1
artifact: proposal
change: render-docs-mermaid-diagrams-01m9qp23br1p8bwn0cvb74yrnf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/922
---

# Render Mermaid diagrams during the documentation build

## Why

Readers currently see Mermaid source in the HTML workflow guide. They need to follow decisions and message exchanges without running scripts or consulting another service.

## What Changes

Render the documented flowchart and sequence syntax as accessible inline SVG figures. Fail the build with source context for unsupported or malformed diagrams. Preserve ordinary code blocks and downloadable Markdown.

## Capabilities

### Modified Capabilities

- `delivery-preflight-and-parity` adds deterministic diagram rendering to the static documentation build contract.

## Impact

Limit implementation to `scripts/render-mermaid.mjs`, `scripts/build-docs-site.mjs` and `tests/docs-site.mjs`. Leave documentation sources, manifests, installed profiles, legacy files and CI unchanged. Full Mermaid compatibility and browser rendering libraries are out of scope. The Driver may freeze this plan locally. Implementation requires Supervisor charter review and an explicit local grant. Publication and archive remain separate.
