---
metadata_version: 1
artifact: design
change: harden-supervisor-core-dir-1372113107-01mapn3h6ebg48v5f83f5ypate
---

## Context

Hosts choose their own `recordsRoot` and tests use temporary directories. The caller supplies the SHA-256 digest of the intended spawn bytes.

## Goals / Non-Goals

Keep both supervisor paths canonical and reject substituted directories and unsafe intents. Preserve caller authority, record formats and settlement rules.

## Decisions

Use one path validator without a hardcoded root. The digest binds content while Windows lstat snapshots bind directory identity. Check each poll and recheck before publishing. POSIX retains its private directory descriptor and opens the intent without following links or blocking on a FIFO. Compare the bounded read length with fstat before hashing.

## Risks / Trade-offs

Path checks cannot make Windows filesystem operations atomic. Keep private directory permissions and existing record checks. Exercise substitutions with synthetic metadata to avoid requiring Windows link privileges.
