---
metadata_version: 1
artifact: design
change: docs-lab-promotion-and-docs-dedup-01m9qyqvmrjxctnqabm0t1z3vp
---

## Context

The site builds from docs-lab alone. Repository guides also serve as test inputs and stable links for maintainers. Moving whole files would either expose internal procedures on the site or break those references.

## Goals / Non-Goals

Make every operator workflow reachable in the existing navigation. Preserve the acme-notes sequence, executable installation recipes, private workspace boundaries and maintainer evidence. Leave runtime behavior and the parallel Hindsight scaffolding work independent.

## Decisions

Audit each docs/*.md section against the message map, including subjects absent from the site. Classify walkthroughs separately from pins, normative rules and tested examples. Give each task one walkthrough with prerequisites, effects, verification and stop conditions. Link other pages to that section.

| Reader question | Site owner under docs-lab |
| --- | --- |
| Which hosts and catalogs support discovery? | reference/supported-tools.md explains manifests, Kilo, Pi, skills.sh and SkillsLLM. start/installation.md owns installation and detect-agents/setup.mjs usage. |
| Where do rules and identity live? | customize/project-config.md covers OpenSpec 2.4.1 settings, presets, lifecycle and metadata with Dataview. customize/reviewer-and-worker-backends.md owns Hindsight role restrictions and host secrets. |
| How does work enter a wave? | guides/release-train-supervision.md explains public approval, holds, Wave-Train, Refinery and asynchronous decisions. |
| How do I schedule reports? | multi-repo/delivery-wiki-and-skills.md explains vault context, memory bank choice and external schedulers. reference/cli.md owns precise intake, heartbeat and digest syntax. |
| Where do I resume? | guides/planning-and-delivery.md explains proposal stops and timeout limits. help/troubleshooting.md owns ADR 005 scratch and receipt recovery. |

Retain anchor-compatible links in getting-started, openspec-operator-tutorial, claude-installation, package-installation, openspec-workflow, delivery-operations, openspec-installation and environment-preparation. Use repository-relative links into docs-lab. Keep the published pages self-contained. Preserve the runbook route to Codex launch and approval troubleshooting.

## Risks / Trade-offs

- A relocated example can leave a passing but irrelevant test. Check each moved assertion against its specific page and verify the source link and surviving contract separately. Keep packaging, release, CI, safety and negative controls intact.
- A concurrent pin change could invalidate the baseline. Leave versions untouched and flag overlap for reconciliation before integration.
- A plausible example can imply unauthorized setup. Verify flags against local sources and distinguish external configuration from shipped functionality. Use synthetic data with no live scheduler or memory connection.
- Stop after the validated plan commit until Supervisor review and separate approval and local grant. Respect the earlier of the remaining 90-minute budget and 2026-12-13T18:43:25Z. Keep the inherited token, packet, round and attempt ceilings. Independent candidate review and protected finish remain separate.
