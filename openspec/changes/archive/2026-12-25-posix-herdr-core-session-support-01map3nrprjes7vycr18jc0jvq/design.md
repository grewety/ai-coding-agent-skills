---
metadata_version: 1
artifact: design
change: posix-herdr-core-session-support-01map3nrprjes7vycr18jc0jvq
---

## Context

Core exposes terminal frames separately from agent lifecycle. Unix socket paths can be replaced during observation.

## Goals / Non-Goals

Bind the socket, server, terminal and physical workspace across reads. Keep Windows Job custody and independent review separate. Never infer permission from attachment.

## Decisions

Require stable matching hc/server versions from 0.1.23 on POSIX. Leave lifecycle classification unqualified until agent evidence exists. Pin a separate qualification digest in the local grant. Reuse Linux subreaper settlement and private request transport. macOS lacks that containment backend and must refuse exclusive launches.

## Risks / Trade-offs

Identity drift stops work and may require operator reconciliation. Offline fixtures do not qualify a live host.
