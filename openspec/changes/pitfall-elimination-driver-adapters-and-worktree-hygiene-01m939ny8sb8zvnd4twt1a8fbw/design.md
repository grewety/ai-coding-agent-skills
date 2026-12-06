---
metadata_version: 1
artifact: design
change: pitfall-elimination-driver-adapters-and-worktree-hygiene-01m939ny8sb8zvnd4twt1a8fbw
---

## Context

The Supervisor already owns explicit Orca and Windows Herdr routes, private handovers and launch custody. The delivery runtime already supplies bounded, read-only `pr-watch --settle-all`; reuse its public CLI contract through the adopting runtime's existing pin. The integrated head includes the Windows Herdr prerequisite. Choose Task-Guided for prescribed operations and separate local, publication and closeout authority.

## Goals / Non-Goals

Keep the Supervisor package self-contained and under 50 files with Hermes `verdict: safe` and `addedFindings: 0`. Preserve existing route selection, role qualification, owner-private storage and single-change grant identity. Exclude machine-local paths, credentials and computed `process.env[k]` access from tracked code. Keep Wave 4A isolation and retain explicit authorization for external runs, remote writes and retirement.

## Decisions

1. Validate the existing route first and write oversized or multiline briefs through the private record path under `$RECORDS_ROOT/changes/<change_id>/`. Use an immutable request-bound name and retry by verifying the existing bytes. Check the rendered pointer length after quoting and fail before terminal submission on overflow. Escape single quotes according to the qualified transport and keep dollar signs literal. Keep existing single-line prompts that fit. For an existing linked worktree, omit the creation-only Orca flags --repo and --name. Bind reuse to exact settled dispatch, terminal and worktree readback and select --terminal for reuse. Select --agent for a fresh terminal in the same bound worktree. Use argument vectors for `orca orchestration reply --id <msg_id> --run <run_id> --body <text> --json` and `orca orchestration send --run <run_id> --to <term_handle> --dispatch-id <ctx_id> --subject <subj> --body <text> --json`. Route asks, questions and escalations by original message identity.
2. Resolve Codex attachment arguments before launch, including equivalent option spellings, and reject overlapping private roots on Windows with canonical case-insensitive path comparison. Keep any existing handover flow within an independently authorized, non-overlapping route and refuse the launch where custody would be lost. Supply `-c check_for_update_on_startup=false` by default on Codex launches through each qualified argv-capable adapter. Orca 1.4.251 has no native Codex argument passthrough. Keep its launch route available and use host Codex configuration or a qualified argv-capable route for startup settings. Preserve explicitly supplied supported overrides.
3. Use descriptor-based `openSync`, `fstatSync`, `readSync` and `writeSync` across dynamic Supervisor record I/O. Use `O_NOFOLLOW` where supported. Native Node on Windows lacks that constant, so require private canonical parent custody, reject symlinks and reparse/redirection evidence on ancestors and the leaf, and match the opened regular-file identity to pre- and post-open path observations before use. Fail closed when identity or custody cannot be proved. Create files exclusively at private destinations, fully write and flush before publication, recheck destination custody, preserve atomic no-clobber semantics for new records and retain established atomic replacement for authorized checkpoints.
4. Bind retirement to a proof of ownership and cleanliness before mutation. For Orca, run `orca orchestration worker-stop --dispatch <id>`, verify settlement, run `orca terminal close --terminal <h>`, verify closure, then run `orca worktree rm --worktree "path:<wt>" --json` and reconcile Orca and Git readback. For Core, use the qualified `hc kill` then `hc rm` operations for the owned runtime assets before Git worktree removal. Select Git-only cleanup up front on a verified non-Orca host. Never treat an Orca transport or registry failure as a reason to fall back. Revalidate each step, use no force options and quarantine eligible residual scratch by an ownership-checked same-filesystem move.
5. Bind scanner workdir and approved target scope to the verified linked checkout. Permit native OpenGrep fallback only for the established Aikido exit-2 linked-worktree failure, retaining backend, revision, scope and verdict. Bind existing `pr-watch --settle-all` to the exact PR head, deadline and complete inventory, including the Deep Review check where adopted. For separately authorized protected squash, prove the configured `git user.email` against authenticated verified GitHub identity evidence, refuse ambiguity or changed readback and append the literal pair to `gh pr merge --squash` with expected-head protection. These helpers confer no scan, publish or merge grants.
6. Add a read-only companion preflight for skill-modifying plans using literal project declarations and tracked test assertions, with explicit candidates for owning docs and bundle metadata. Report the reason for each required path and block missing scope or unresolved ownership. For this plan the wiki project declaration and four named test files were checked. The package-bound manifest and literal packaging version expect a bump. Documentation assertions tie the matching operations bundle and Supervisor pins to README, Claude installation, delivery operations and the workflow guide. The endpoint inventory and release-notes rejection tests cover package bytes; retain their fixtures and update only affected expectations. The coordinator approved a version-pin-only workflow guide hunk with Supervisor union-merge on rebase.

The documentation test checks that `docs/openspec-installation.md` names the operations bundle and skills. Its version assertions explicitly exclude that guide, which carries no corresponding version pins. The companion preflight still inspects it for coupling and reports any future drift.

## Risks / Trade-offs

- Adapter/version drift → read back exact capabilities before enabling live routes and exercise synthetic argv and failure tests first.
- Interrupted cleanup or record publication → preserve the original operation identity and re-observe live state. Retain dirty, unverified and legacy assets.
- Windows path or ACL ambiguity → stop before reading, writing, spawning or retiring when required custody is unavailable.
- Parallel documentation edits → reconcile version-only hunks with #222 and rerun affected gates on the final candidate.

## Migration Plan

Keep valid existing bindings, records and entrypoints readable. Publish the compatible package and bundle version update only through protected finish. Verify native behaviors on Windows, macOS and Linux, package and run the pinned release scan on complete packages. Preserve existing deployment, external scan, live qualification and wiki-write gates.
