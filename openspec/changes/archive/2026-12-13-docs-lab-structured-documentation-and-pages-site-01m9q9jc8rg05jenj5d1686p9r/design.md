---
metadata_version: 1
artifact: design
change: docs-lab-structured-documentation-and-pages-site-01m9q9jc8rg05jenj5d1686p9r
---

## Context

The public site lives below a project prefix. The distribution also builds minimal packaging fixtures without documentation. The parity verifier already walks every local file, so an omitted local page could otherwise escape remote comparison.

## Goals / Non-Goals

Provide a navigable reading path and machine-readable copies from one source. Preserve existing installation and checksum contracts. Leave skill behavior, existing guides, release workflows and actual deployment outside this implementation.

## Decisions

- Map each reader job to one page. Start with environment preparation and installation, then follow a concrete change through review and closure. Separate procedural guides from lookup tables. Check commands against canonical skill sources, package metadata and CLI help. Keep this repository's OpenSpec 2.4.0 pin distinct from newer host guidance.
- Teach the topology choice before any repository writes. Trace a foreign fork from store provisioning through explicit store selection, wiki reconciliation, diff review and separate product and store revision checks. Distinguish lane ownership from native task progress.
- Collect regular Markdown files in sorted order before replacing output. Reject symlinks, unsafe names, source overlap and broken references. Build heading and page indexes first so forward links work. Use relative HTML routes and absolute project-prefixed URLs in llms.txt. Preserve raw bytes separately.
- Render a bounded Markdown subset with escaped text and attribute values, allowlisted link destinations and inert Mermaid source. Local CSS and JavaScript enhance semantic navigation, theme selection and code copying. Native links, headings and disclosure controls work without JavaScript. Avoid a client-side framework or CDN dependency.
- Stage validated docs and assets before replacement. The current distribution writes downloads after endpoint generation, so ensure documentation validation precedes that operation. Keep package inventories separate. Require the companion index and docs entry point together when documentation is present, then reuse recursive byte comparison.

## Risks and verification

A narrow renderer can silently lose formatting. Exercise tables, alerts, anchors, fenced code, malicious markup and nested routes in fixtures. Compare two complete builds and compare protected files against a docs-free build. Check README links, keyboard access, narrow layouts and both color schemes. Simulate stale remote bytes locally. Rollback restores the prior distribution from its source revision without changing installation paths.
