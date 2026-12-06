---
metadata_version: 1
artifact: design
change: windows-herdr-implementer-runtime-multiplexing-01m939hvt215m4r9vv7nvxkceq
---
# Design

## Context

The existing direct worker uses Linux-specific supervision and settlement. The Herdr pane parser and lifecycle watcher offer Windows Core identity and passive observations. A recognized terminal frame alone cannot establish original worker exit or quiescence.

## Goals / Non-Goals

Preserve the exclusive assignment, role slot, Driver-only task and Git writes, bounded request transport and sealed handover. Use the existing Core helpers and package entries. Supervisor dispatch, Linux process semantics and unqualified clients stay outside this change.

## Decisions

1. **Explicit backend selection.** Select the Windows Core route only from a sealed assignment that pins the exact native executable, version, canonical Git worktree and worker binding. Verify native Win32 and PowerShell, Core 0.1.23 or later, and exact host/live qualification for the chosen tuple. Keep existing unselected routes and historical records compatible. Keep platform guards on Linux-supervised entry points and preserve existing macOS direct-process behavior.
2. **Identity and custody.** Bind `coreId`, `coreVersion`, `address`, `created_ms`, `pid`, `dev:ino`, Core session, Herdr workspace, canonical Git worktree and terminal identity before delivering the request. Recheck around reads, writes, interruption, recovery and owned-terminal cleanup. Refuse missing, changed or uncertain readback without retrying into a different terminal. Reuse the exclusive host/change claim and role reservation. Reserve before launch, record the original attempt durably, and preserve both claims when settlement is uncertain.
3. **Request and settlement.** Send the request on stdin or via an owner-private request file referenced by path. Keep prompt bytes out of argv and terminal command text. Keep `prohibitMultiplexers: true` on worker requests, with Core serving as the orchestrator-owned outer terminal. Require native exit and original-process-tree quiescence evidence plus matching sealed handover before accepting output, releasing claims or issuing a replacement. A frame or vanished terminal alone is insufficient. Driver alone admits output against the allowlist and makes Git and task writes.
4. **Windows portability.** Use `realpathSync.native` for canonical Windows path identity, including 8.3 paths such as `RUNNER~1`, while retaining refusal of symlinks and untrusted reparse paths. Any Windows ACL check keeps `privatePath()` semantics, recognizes both the user SID and elevated token owner using `$privateOwners = @($user.Value, $identity.Owner.Value)`, and uses pure .NET via `[IO.DirectoryInfo]::new(...)`, pinned `PSModulePath` and `-InputFormat None`. Keep Windows ACL logic independent of module cmdlets such as `Get-Acl`, `New-Object` and `Write-Output`.
5. **Packaging.** Extend existing scripts and references. Orchestration starts at 50 files and adds zero files. Cap both packages at 50 and keep shared scripts byte-identical. Update affected package and marketplace versions and contract and inventory assertions. Promote the delta into the existing current spec and retain its identity header.

## Risks / Trade-offs

- A Core CLI can accept a send while the terminal disappears or changes. Pin one attempt and reconcile its original identities and process evidence. Stop on uncertainty and retain the role slot.
- Drive-local ACL semantics and short-name aliases can behave differently on hosted Windows. Add targeted red/green cases first for permitted and refused assignments, path/ACL behavior, request bytes, nested multiplexer refusal and settlement/recovery, then run offline tests on hosted Windows, macOS and Ubuntu.
- The separate bounded native pilot uses local `hc.exe` 0.1.23, a disposable owned session, a synthetic request, one qualified worker, and an isolated checkout and evidence directory. Under a separate live grant, retain the exact executable/client pins, host and terminal identity, request transport, native exit, original-process-tree settlement and ownership-bound cleanup readbacks. Never stop or restart the shared Core server. Machine-local paths belong only in private evidence. An unproved capability blocks acceptance.
- Finish remains separate. Before local acceptance, run the focused test files, `npm test`, `npm run build`, both strict validators and exact-candidate independent review. Use trusted Hermes baseline/candidate comparison and package inventory gates as applicable to the selected phase. Coordinate shared marketplace and companion edits with #230.
