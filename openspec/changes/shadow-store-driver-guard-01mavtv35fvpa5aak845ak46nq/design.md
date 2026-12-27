---
metadata_version: 1
artifact: design
change: shadow-store-driver-guard-01mavtv35fvpa5aak845ak46nq
---

## Context

Wave planning sees the vault and product binding. Integration may use a different linked worktree, so an earlier clean result cannot establish that the Driver left it clean.

## Goals / Non-Goals

Protect external specs without changing store selection, granting writes or touching user files.

## Decisions

- Reuse registered project and store bindings. Check for a real vault specs directory and compare the product Git inventory with the filesystem. Include empty and ignored local directories. Treat unsafe links and failed reads as uncertain, never as proof of absence.
- Keep per-project guard data separate from readiness warnings so a clean external project stays eligible. A tracked product tree alone remains ordinary. Escalate conflicting explicit configuration.
- Render fixed instructions from verified guard data before transport sizing and prompt approval. Preserve exact reviewed bytes on retries and stop on mismatches. Never interpolate vault text into commands.
- Recheck the exact Driver checkout before integration, even without Next briefs. Hold configured external projects on unexpected local content. For inferred stores warn and require explicit diff verification before any copy.

## Risks / Trade-offs

Vault mirrors can outlive migrations. Requiring absence of tracked product specs limits false positives. Synthetic repositories cover tracked, clean, ignored and newly created trees without touching installations.
