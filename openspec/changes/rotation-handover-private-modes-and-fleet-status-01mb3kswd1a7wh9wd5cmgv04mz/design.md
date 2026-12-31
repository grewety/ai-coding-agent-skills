---
metadata_version: 1
artifact: design
change: rotation-handover-private-modes-and-fleet-status-01mb3kswd1a7wh9wd5cmgv04mz
---
# Design

## Context

At base 6684edbb, `wiki-wave.mjs:emitWave` uses general-purpose `atomicWrite` for JSON handovers and prompts. Session rotation already publishes bytes but recursively creates the wave directory between two checks, skipping the intermediate directory and the privacy of replacement targets. The relevant block is `session-rotation.mjs:586–593` near `rotationDocuments`. The fleet observer discards path context, skips files directly under waves and cannot distinguish default absence from binding failure.

## Goals / Non-Goals

Make both producers satisfy the private reader contract. Let operators locate unsafe entries and recognize two narrowly defined advisories without changing the meaning of train state. Keep the merged concurrent Next policy, project isolation, all-project planning, grant bounds, deadlines, pause and launch checks intact. Exclude repair, grant creation, tick changes and changes to real vaults.

## Decisions

### Share publication at the adapter boundary

Place a private document helper in `session-rotation-adapters.mjs`. Keep general vault writes in `lib.mjs` unchanged and shared `record-io.mjs` byte-identical across packages. Preserve explicit CLI paths, stdout, dry runs and serialization. Resolve each target and retain `assertUnlinkedPath` along the full chain. Verify the session root, create missing owned directories one component at a time with mode 0700, and call `verifyPrivateDirectory` before descending. Check the immediate parent for every output and also `waves/` for any `waves/<wave>/` layout. Reject junctions, reparse points, wrong types, foreign owners and unsafe existing modes. On Windows require the record writer's ACL verification.

Preflight both destinations before publishing either. For existing files require a stable regular owner-private destination using bounded `readBytes` with `ownerOnly: true` and POSIX mode checks or verified Windows ACLs. Only clean leaf absence permits creation. Pass buffers to `publishBytes` with replacement enabled and recheck directory and destination custody in `beforePublish`. Retain its exclusive 0600 staging, identity checks and cleanup. Verify final privacy before launch. A post-write chmod would leave an exposure window. Atomicity is per document. If a later write fails, stop rotation and retain the already private document for inspection.

### Carry safe diagnostic context

Pass a project-scoped record context from `recordsDirectory` to private probes, including the first root check. Keep `privateEntry` owner equality and `(mode & 0o077) === 0` on POSIX. At the failure site map the path to a bounded, contained list of components using native path rules. Accept only known record layouts and validated safe names. Join with forward slashes, use `.` for the root and a constant `[redacted]` for untrusted components or uncertain containment. Never resolve a suspect link for display. Propagate only allowlisted fields to `observer`, including for nested directories, inbox, budget, grants, locks, claims, slots and waves. Keep the existing vault identifier. Use fixed remediation text for ownership and mode checks. Never serialize raw exceptions, private roots, binding paths, file data or secrets. Windows fleet reads retain in-process structural, identity and readability checks without ACL subprocesses.

### Classify evidence after validation

Keep grant parsing ahead of absence detection. Under clean absence scan the bounded inventory through stable probes. Check change directories for runner slots and waves for direct wave JSON as well as nested state. A lock with handover, claims, settlements, extensions, updates, receipts, unsafe entries or incomplete scans disqualify the advisory. Fail with `invalid-evidence` and error severity on conflicts. Set the handover flag only after the entire scan succeeds. Safe rotation companions are neutral. Keep the train diagnostic's existing four keys plus severity, null bounds, independent pause and normal lock, held, ended, ready and idle precedence. Update the exact fixture and modified requirement together.

Track binding source before lookup. Prefer the local platform key then the plain key. Reject invalid or foreign-only declarations without falling through. Use the ADR 005 project directory returned by `standaloneRoots` directly, still excluding the global records override. For default ENOENT verify the parent chain, accessibility and stable identity around a repeated no-follow leaf check. Require verified lane inventory including a readable briefs parent and zero Now count. Optional absence under a verified parent is empty. Unknown counts, races, broken links, missing parents and explicit overrides remain errors. Preserve null train, budget and pending notes in both missing-root cases. Keep normal absent inbox and budget semantics under an existing root.

### Distribution and Rule 5

Prefer the existing 57 files. Keep each script within 900 lines and 50,000 bytes, SKILL.md within 18,450 bytes and the synchronized spec below 45,000 bytes. Extract cohesive internal logic for headroom. Any necessary additional module needs scope reconciliation and `wiki-runtime.mjs` registration with historical manifest compatibility within 60 files.

In the same implementation change bump canonical wiki sync, scaffold and CLI package versions and the delivery-operations marketplace bundle. Synchronize CHANGELOG, README, root and delivery-operations AGENTS, SKILL.md and the delivery-operations, environment-preparation, Claude installation, OpenSpec installation and workflow guides. Check commands, prerequisites, version pins, links and diagnostic examples against actual packaging. Update documentation, packaging, bootstrap, release and delivery fixtures together. Keep optional bundles isolated.

## Risks / Trade-offs

- Existing permissive paths will fail. Give operator remediation and prove inspection leaves bytes and modes untouched.
- A benign-looking handover can mask runner activity. Test each conflict alone and beside a handover, safe companions, pause, malformed grants and mixed healthy projects.
- Use isolated homes and synthetic roots for both writers, three umasks, ACL failures, path swaps, hostile names, root provenance and golden schema output. Trap subprocesses and writes during fleet inspection. Check JSON, text and stderr for secret sentinels. Require native Linux, macOS and Windows evidence before claiming parity.
- Roll back through a reviewed package revision if needed. No persistent schema migration or automatic permission change is required.
