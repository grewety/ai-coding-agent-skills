---
metadata_version: 1
artifact: design
change: fleet-status-optional-state-diagnostics-01mb1e9286822z3zjw5k4wxaej
---
# Design

## Context

The snapshot observer converts exceptions to scoped diagnostics and nulls. Mandatory reads in `budgetAt`, `busTarget` and directory counting send healthy absence through that path. The current golden snapshot expects a missing-ledger error and the partial beta fixture expects a missing lane to be null. The train observer already distinguishes absent (undefined) from invalid (null) grants before collapsing them into one failure.

## Goals / Non-Goals

Limit quiet absence to the specified entries. Keep schema 1, independent fields, bounded reads, redaction and read-only discovery. Leave runner admission, rotation bounds, vault writers, upgrades and historical release evidence intact.

## Decisions

1. Validate ancestry before absence. Check real directories, access and stable identity before and after optional probes. Reject links including dangling links, junctions, reparse points, wrong types and permission failures. Never catch a general ENOENT from a nested read as proof of absence. Retain the observer boundary with safe field reasons only.
2. Check the records root and each present entry in process for readability, expected type (real directory or regular file), stable `realpath` and filesystem identity. Reject symlinks, junctions, reparse points and wrong types at the entry or anywhere in its ancestry.
   - On POSIX (`process.platform !== "win32"`), additionally require `uid === process.geteuid()` and `(mode & 0o077) === 0` on the records root and each present records entry.
   - On Windows (`process.platform === "win32"`), private-record writers in `record-io.mjs` enforce NTFS ACL privacy. Fleet status performs the structural and readability checks without calling `verifyWindowsAcl` or spawning any subprocess. A healthy vault receives no diagnostic for the absence of an ACL probe.
   - Use `readBytes` with `missing: true` and the existing 1 MiB bound for the ledger. Only a null byte result means missing. Parse even empty buffers and validate schema, identity, limits and events. Keep uncapped usage distinct.
3. Probe each lane under a verified `briefs` parent and the note inbox under verified records. Only a missing child yields zero. Count regular eligible files as today. Preserve the existing init and project-add loops over lanes plus shipped, including empty markers. Never create missing directories during observation.
4. Resolve the hashed sibling locator and validate any explicit external absolute state path. A clean absent locator with no conflicting state means no bus. Reject an override with inconsistent or unbound existing state. For present state require exact local host, platform, path and vault identity pins before probing the bus directory and target. Missing bus or target then returns internal null. Keep schema 1 inbox counts null without a new bus key. Preserve configured target attribution, staged receipts and independent notes.
5. Scan all wave evidence before assigning a handover-only reason. Require a real readable handover without reading its contents into diagnostics. For a handover without a grant, apply the following rule. Report `unverified` with `train.reason: "handover-without-grant"`, null wave and bounds, and the diagnostic `{ vault, project, field: "train", reason: "handover-without-grant" }`. The rotation companions `rotation-prompt.md` and the rotation ledger (for example `rotation.json`) under `waves/<wave>/` do not count as active runner evidence or change the reason to `invalid-evidence`. Assert the train fields and exact diagnostic in fixtures for `handover.md` alone and alongside both companions. Any invalid grant, conflicting lock, state file, claim, settlement or extension evidence takes precedence over that classification. Preserve clean idle, pause independence, verified grant precedence and rotation checks.

## Risks / Trade-offs

- Never call `verifyWindowsAcl` (which launches `pwsh.exe`) or `privateRecordsRoot` (which invokes Git) from fleet status. Cover POSIX denied reads, owner mismatch and unsafe permissions even under elevated test users. Pair a healthy Windows fixture with unreadable, wrong-type, junction and other reparse-point fixtures. Assert scoped diagnostics for failures and trap subprocess calls on both platforms.
- A broad absence fallback could hide corruption. Pair each quiet fixture with unsafe siblings, missing parents, conflicting pins and read failures. Check exact diagnostic scope and reasons, secret canaries, unchanged trees and subprocess traps.
- Scaffold starts at 45,833 bytes and the contributor chain at 24,574 bytes. Preserve marker loops and make only same-width version changes where possible. Update current pins, documentation, changelog and test fixtures together. Preserve genuine historical pins. Rollback requires only reverting the implementation under separate authority because no state migration occurs.
