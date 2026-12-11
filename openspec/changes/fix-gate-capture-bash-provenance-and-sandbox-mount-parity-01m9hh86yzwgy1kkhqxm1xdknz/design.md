---
metadata_version: 1
artifact: design
change: fix-gate-capture-bash-provenance-and-sandbox-mount-parity-01m9hh86yzwgy1kkhqxm1xdknz
---

## Windows gate capture

Git Bash exports `SYSTEMROOT`. Copying the environment into a JavaScript object makes lookups case-sensitive, so the Windows shim launcher fails before it can record command provenance. Resolve `PATH` and `SYSTEMROOT` case-insensitively and reject ambiguous spellings. Keep native shim argument validation and exact evidence replay.

## Linux AgY containment

Avrea places its test scratch directories under `/dev/shm`. Bubblewrap supplies an isolated `/dev`, and the checkout bind needs only a dedicated descendant under a sandbox-local `/dev/shm` directory. Permit those descendants while rejecting overlaps with `/dev/shm` itself, other device paths and the remaining sandbox mounts. Keep workspace, profile, protected state and Git separation checks.
