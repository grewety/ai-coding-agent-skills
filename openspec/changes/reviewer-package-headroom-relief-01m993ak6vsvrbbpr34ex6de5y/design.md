---
metadata_version: 1
artifact: design
change: reviewer-package-headroom-relief-01m993ak6vsvrbbpr34ex6de5y
---

## Context

The reviewer starts at 50 files. The preflight script and skill guide are near their distribution caps.

## Goals / Non-Goals

- Ship at most 45 files, a preflight module of at most 45,000 bytes, and a skill guide of at most 5,800 characters.
- Keep scripts below the 49,500-byte warning threshold where possible.
- Preserve host-path filtering, custody, settlement, spend and historical replay. Preserve shared scripts and documented CLI entrypoints.
- Exclude publication, integration and archive.

## Decisions

- Consolidate bounded worker supervision with handoff, Antigravity setup with implementer sandboxing, and post-worker observations with recovery. Keep retirement guidance in the terminal adapter reference.
- Move review helpers into existing modules. Re-export moved preflight interfaces from their original module.
- Verify the consolidated runtime against its exact inventory and retained digest. Continue to verify older packages using their existing inventory rules.

## Risks / Trade-offs

- Moved code can introduce import-order failures or drop a runtime file from the pin. Exercise standalone entrypoints, package builds and both inventory layouts.
- Keep the spec delta compact to fit the current capability's remaining space when promoted.
