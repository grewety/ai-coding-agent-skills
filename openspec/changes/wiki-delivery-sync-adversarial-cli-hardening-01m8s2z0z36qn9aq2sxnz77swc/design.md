---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-adversarial-cli-hardening-01m8s2z0z36qn9aq2sxnz77swc
---

# Design

## Context

The scaffold previews and hashes files but some checks precede its lock. Overlap lookup can stop at an early proposal, while reconciliation currently couples linked checkout enumeration to primary HEAD and omits the verified host from remote selectors. The existing vault specification and proposal define the preserved behavior and boundaries.

## Goals / Non-Goals

**Goals:** Bind writes and observations to verified identities and snapshots, report unsafe inputs without losing other findings, and cover the resulting behavior deterministically.

**Non-Goals:** Change vault layout, starter ZIP schema or the OpenSpec delivery control plane.

## Decisions

- Revalidate the collision snapshot and manifest/source hashes under the existing lock. For creation use exclusive creation; for replacement require a platform-supported conditional mutation that atomically binds the replacement to the observed target identity and bytes, or preserve both the edited bytes and replacement without overwriting the target and report a deterministic conflict. A separate check followed by rename is insufficient. If the required guarantee cannot be established on Linux, macOS or Windows, fail closed before replacing the target. Deterministic mocks must inject an outside edit after the last check and at the mutation boundary for each supported behavior.
- Treat effective host plus owner/name as identity; validate explicitly present hosts and preserve existing customized project files during host migration. Hostless legacy defaults remain supported. Treating owner/name alone as identity conflates providers.
- Require PROJECT.md and cross-check private bindings before deciding a project is vault-only. Inspect every verified matching worktree, reject conflicting evidence or use an explicitly selected authority, and map each spec scope to its canonical directory for path comparison. Selecting the first worktree makes result order-dependent.
- Carry verified host to supported remote queries; retain pending status for unsupported providers. Track verified checkout availability separately from HEAD existence so unborn primary branches do not hide linked worktrees.
- Validate directory components before path construction and convert tracked symlink observations into structured findings without suppressing subsequent checks. Use deterministic mocks and static inspection for race and traversal cases; do not create exploit or race PoCs.
- Bump the wiki skill and its containing bundle and reconcile every affected version, documentation and file inventory assertion, including packaging, well-known, publishing and documentation tests. Preserve complete package contents and the separate operations bundle.

## Risks / Trade-offs

- External edits can occur outside cooperative locks → require atomic conditional replacement or fail closed; deterministic tests exercise the final check-to-write interleaving and verify preservation of edited bytes.
- Stricter identity checks can reject previously tolerated invalid inputs → provide deterministic errors and preserve legitimate legacy defaults.
- Platform and scanner evidence may be unavailable locally → report actual coverage and stop when required evidence is missing; never claim an unrun gate passed.

## Migration Plan

Existing valid vault layouts and starter schema remain unchanged. Upgrade the packaged runtime through its existing preview and confirmation flow; preserve customized content and stop on conflicting state. Revert the package through the authorized project workflow if necessary, without overwriting vault data. Publication and live-vault upgrades require their own grants.
