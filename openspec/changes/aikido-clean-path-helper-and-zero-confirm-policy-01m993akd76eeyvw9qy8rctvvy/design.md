---
metadata_version: 1
artifact: design
change: aikido-clean-path-helper-and-zero-confirm-policy-01m993akd76eeyvw9qy8rctvvy
---

## Context

The Supervisor and wiki runtime ship separate copies of the record I/O module. Both rely on native file and directory identity to protect private records.

## Goals / Non-Goals

Validate paths before record I/O and publish a portable Supervisor reference for approach selection and wave closeout. Keep protected publication, filesystem custody and wiki authority under existing controls.

## Decisions

- Resolve the candidate against the root and compute its relative path. Reject parent traversal, absolute relative results, and the root unless explicitly allowed. Validate record paths before deriving their containing directory.
- Check stage paths against the destination directory. Retain the directory identity, leaf, open flags, descriptor checks, same-node checks and Windows ACL verification.
- Keep the shared files byte-identical and test both packaging inventories.
- Apply the safe, reversible default within the held grant. Use a one-line audit note for routine choices and a Decision Card at a governance gate. Use the wave recap to prioritize engineering briefs and retire pitfall rules verified in code.
