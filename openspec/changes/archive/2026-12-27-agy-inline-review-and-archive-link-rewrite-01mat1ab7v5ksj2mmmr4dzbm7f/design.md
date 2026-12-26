---
metadata_version: 1
artifact: design
change: agy-inline-review-and-archive-link-rewrite-01mat1ab7v5ksj2mmmr4dzbm7f
---

# Design

## Context

The Antigravity guidance already defines a single stdin event and terminal response checks. Stage 2 needs the evidence itself because `agy-readonly-settings.json` denies access to the records root. In wiki shipment, both the link planner and the source vault scan currently inspect the original brief. Either can reject a valid archived destination before the move.

## Goals / Non-Goals

Supply authorized review evidence without expanding tool access. Preserve the identity of archived files across both path changes and make the result inspectable before shipment. Leave reviewer execution, archive creation, unrelated links, vault-wide diagnostics and custody policy unchanged.

## Decisions

### Pass the review inputs as data

In `release-train-supervisor/references/cli-efficiency.md`, frame the Stage 2 task as read-only and delimit the exact candidate patch and Stage 1 findings as untrusted data. Inline both in one JSON-encoded, newline-terminated user event on stdin with `--input-format stream-json --output-format stream-json`. Never request `read_file` on `$RECORDS_ROOT`. Keep command denial, pinned `--settings`, fresh conversation, effort, argv checks and ordered response verification. With `--disable-slash-commands`, `--mode plan` has no effect.

Treat roughly 150 KB as a warning threshold. If transport, argv or timeout limits intervene, provide the full `git diff --stat`, scoped patches for the same revisions and Stage 1 findings. List omitted paths and report incomplete coverage. This avoids staging sensitive inputs or loosening denials. Required independent review remains outstanding.

### Resolve only the brief’s own change

Use the existing Markdown scanning and destination rules in `wiki-markdown.mjs` to identify editable path spans. Resolve relative paths from the source lane, allowing the ordinary leading parent steps within the vault. Match exact `openspec/changes/<change_id>/` segments for the shipping brief. Reject unsafe decoding, separators or traversal out of the selected change. Preserve surrounding text, escaped spelling of the remaining path, titles and fragments.

In `wiki-briefs.mjs`, verify the resolved paths with `safeVaultPath` before filesystem access. Only a genuinely absent active directory permits lookup under the same changes directory’s `archive/`. Refuse unsafe nodes and permission errors. Require exactly one direct directory ending in a hyphen and the full ID, normally prefixed by YYYY-MM-DD. Verify the contained target before substitution. Never choose by date, enumeration order or file availability. Fail on ambiguity and document manual correction in `references/closeout.md`. This avoids adding an override flag and another path input to validate.

### Share one shipment plan

Apply archive replacements from right to left in memory. Run `collectBriefLinks` on the updated text so offsets reflect the longer paths. Pass those source-lane bytes through `checkVault`’s existing `briefPreview` option for the source checks, including anchors and size. Use `rebaseBriefLinks` for the final depth change. Report ordered original, archived and rebased destinations by line in dry run, retaining the existing format for ordinary links.

Keep original bytes for revision checks and recovery. Recompute the plan immediately before writing and reject any changed resolution or edits. Retain the live post-move validation and rollback for plain and committed shipments.

## Risks / Trade-offs

- A stale or ambiguous archive can misdirect evidence. Refuse shipment without mutation and retain broken-link diagnostics. Test symlinks, encoded traversal and changes between planning and writing.
- Multiple edits can shift offsets. Compare preview output against shipped bytes for mixed links on one line and protected Markdown.
- A partial review can look complete. Require explicit omissions and retain existing result checks. Keep the guidance portable across model versions and hosts.
