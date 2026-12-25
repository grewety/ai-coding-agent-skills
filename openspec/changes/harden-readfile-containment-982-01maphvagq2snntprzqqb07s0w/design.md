---
metadata_version: 1
artifact: design
change: harden-readfile-containment-982-01maphvagq2snntprzqqb07s0w
---

## Context

The POSIX publication path syncs a directory by name. The reviewer hashes common Git configuration when verifying repository topology.

## Goals / Non-Goals

Bind both operations to inspected filesystem objects. Preserve Windows directory behavior and missing config semantics. Leave Git subprocess behavior and existing record readers unchanged.

## Decisions

Check the canonical directory before opening and compare descriptor type, device and inode before syncing. For config, reject links and special files before opening, request nonblocking and no-follow flags where available, and check descriptor identity and size before and after a bounded read. Hash only complete bytes. Close descriptors on every exit.

## Risks / Trade-offs

Configurations above 1 MiB now fail verification. Platforms lacking optional flags depend on metadata checks. These checks cannot prevent edits after verification.

## Verification

Run the offline wave, review, packaging, release and documentation tests, build, candidate preflight against origin/main, issue metadata and strict OpenSpec validation. Keep publication separate.
