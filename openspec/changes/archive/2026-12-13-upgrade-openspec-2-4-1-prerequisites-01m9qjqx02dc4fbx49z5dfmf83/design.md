---
metadata_version: 1
artifact: design
change: upgrade-openspec-2-4-1-prerequisites-01m9qjqx02dc4fbx49z5dfmf83
---

# Design

## Context

The workflow installs an exact CLI in a temporary prefix. The compatibility probe independently checks its version in isolated homes. Wiki discovery currently compares only major and minor numbers.

## Goals / Non-Goals

Align those three checks and all current installation guidance. Leave historical entries, global profiles, tracked Windsurf workflows, reviewer code and the parallel #918 test untouched. No publication or archive.

## Decisions

Pin CI, release references and the live probe to @fission-ai/openspec@2.4.1 on Node 22.20.0+. Check verified numeric major, minor and patch in wiki discovery so 2.4.0 fails and later supported releases remain eligible. Exercise both sides of the boundary and malformed output with local fixtures. Keep existing shell-free discovery and credential isolation.

Release Delivery and openspec-development at 1.28.0, Next at 0.11.4, wiki skill and CLI at 1.24.0 and delivery-operations at 1.31.0. Synchronize scaffold, catalogs, changelog, documentation and package assertions. Keep optional bundles isolated.

## Risks / Trade-offs

Longer prerequisite prose risks exceeding the Delivery ratchet or projected spec ceilings. Replace prior guidance in place, tighten the wiki scenario and check projected sizes before review. Keep the 30,154-byte Delivery ceiling exact and README within 300 lines and 16,000 bytes. Preserve legacy workflow files and require explicit operator authority before any forced initialization or update. Rollback would revert the coordinated repository edits without changing profiles.
