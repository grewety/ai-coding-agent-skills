---
metadata_version: 1
artifact: design
change: delivery-wiki-train-pause-resume-01mb80hzam3vax2kr5d1b524fn
---
# Design

## Context

Fleet reads a standard marker and an optional grant marker independently of train progress. Its default-uninitialized observation can leave train null. The packaged CLI routes fleet separately from general wiki commands, whose outer error handler prints raw messages. The fleet module already uses 882 of 900 lines.

## Goals / Non-Goals

Provide one host-local control path for terminal and cockpit users. Leave transport to the caller. Preserve fleet discovery, snapshot diagnostics and runner authority. No process management, new persistent state or migration of private records.

## Decisions

1. Put mutations and strict argument handling in `wiki-train-control.mjs`. Dispatch before generic parsing from wiki.mjs and the packaged binary. Register both commands in wikiSubcommands and help. Catch import, parser and I/O failures at the control boundary and emit the same fixed stderr line on any failure. Share the exact human and JSON success formatters across both entry points. Emit only validated project and fixed fields. Never run vault code or feed arbitrary exception text to the wrapper.
2. Share narrow read-only selection and grant checks with fleet. Verify the vault and project list from local metadata. Reuse fleetRecordsBinding for ordinary rows and selfRecords with the project profile and settings for wiki, preserving vault identity and verified legacy pins. Reject duplicate, malformed or foreign-only declarations. Compare canonical paths before accepting an override. A sole explicit root can replace a fallback for this invocation only. Verify immediate `train.paused` readback for initialized default or configured roots. Because `fleet-status` has no `--records-root` flag, inspect markers directly on disk for an invocation-only override outside `_meta/local.md`.
3. Walk components with assertUnlinkedPath and reject unsafe parents. Verify live Windows access through existing private record facilities on the write path only. Require exact POSIX owner and modes, stable directory identity and single-link regular files. Only confirmed ENOENT for the default leaf permits nonrecursive private creation. Recheck after creation and on races. Never repair unsafe permissions or follow redirects.
4. Pause skips grant.json entirely so a broken grant cannot prevent a stop. Create an empty marker exclusively with mode 0600 and verify the opened file and directory. Treat EEXIST as success only after fresh validation.
5. Resume reads bounded grant.json using fleet parsing, project matching and the existing pause filename grammar. Expiry leaves a valid marker name eligible for removal and continues to block dispatch. Grant absence selects only the standard name. Preflight all targets, deduplicate, then recheck directory, grant and file identities before each unlink. Remove a distinct grant marker first so the standard stop survives an early failure. Verify final state before reporting success.

## Risks / Trade-offs

- Two unlinks cannot be atomic as a pair. On changed evidence or partial failure stop with a redacted error and re-observe before retry. Avoid recreating a marker over concurrent operator intent. Exercise replacement faults and concurrent exclusive creates in temporary vaults.
- State in both commands’ help in `wiki-help.mjs`, the wiki skill’s `SKILL.md`, `packages/delivery-wiki-cli/README.md` and `docs/delivery-operations.md` that an unbound `--records-root` override applies only to the named directory for that invocation. Explain that `fleet-status` does not observe the override. Document matching configuration for persistent fleet visibility. An absent default stays uninitialized after a no-op resume.
- Keep fleet subprocess traps and exercise both streams with private sentinel values. Cover POSIX umasks 002, 022 and 077, Windows ACLs and reparse points. Record native evidence gaps. Use the existing portfolio suite to run tests/wiki-fleet-status.mjs.

## Migration Plan

Ship the helper in runtimeNames, scaffold and isolated packages. Preserve exact 1.50.0 and 1.51.0 inventories in parseRuntimeOwnership and older supported sets. Prove upgrade, modified-file refusal and fresh installation. An older client can still observe existing markers. Leave private evidence intact on rollback.

The wiki-delivery-sync baseline is 58/60 files. Adding `wiki-train-control.mjs` brings it to 59/60 under a hard cap of 60 files. Each script file must stay at or below 50,000 bytes and 900 lines. Baselines are 47,054 bytes for `wiki-help.mjs` and 43,527 bytes across 882 lines for `wiki-fleet-status.mjs`. Keep SKILL.md within 20,400 bytes, README below 16,000 bytes and the synchronized spec below 45,000 bytes.

Use the proposal’s full list of wiki mechanical companions from AGENTS.md to align bundle, CLI and skill versions, guides, package inventories and test fixtures. Check the OpenSpec installation guide for version drift and refer any required edits outside the listed scope to the Supervisor.
