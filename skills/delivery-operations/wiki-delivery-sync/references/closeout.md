# Evidence-bound closeout

Closeout is an authorized write to one delivered change's brief. Confirm the
selected vault, adopting project and single writer. Treat terminal and
local candidate evidence as observations until the project's integration,
receipt and archive checks agree.

## Verify the sources

1. Read the actual implementation and record-only closure integration readbacks.
   Resolve the full change name, verified issue binding or policy-approved null,
   implementation integration SHA, verified revision, accepted target SHA and
   native dated archive. Check the adopting policy's candidate review, exact gates
   and any required lineage. Use the actual implementation integration SHA for
   `shipped_commit` and the verified UTC closure date for `shipped_date`.
2. Read `merge_authority` in the project profile. For `external`, pass the
   verified 64-character hexadecimal digest with `--receipt` and the full
   40-character integration commit with `--shipped-commit`. An omitted receipt
   or the value `none` fails this check. For `operator` or an omitted authority,
   omit `--receipt` or pass `none` if project policy permits it. The shipped
   brief then records `receipt_sha256: none`.
   Compute SHA-256 of the raw bytes of each required or supplied immutable
   receipt. Match that hash, the archived receipt path and the accepted target
   through the project's verifier. With `openspec-delivery`, use the read-only
   [receipt guard](https://github.com/grewety/ai-coding-agent-skills/blob/main/skills/software-development/openspec-delivery/references/guard.md).
   Confirm change, issue, revisions and archive against the receipt. Verify
   required cleanup before recording terminal completion.
3. Reconcile live Git and GitHub. Under the project, find the exact brief and
   target `briefs/shipped/YYYY-MM/<change_id>.md`. Verify filename and issue
   agreement, canonical confinement, no case aliases, and no competing copy
   in any lane or month. Stop before writing if the integration commit is
   missing, invalid or changed, the archive conflicts, or required receipt
   evidence is missing. An empty, malformed or stale supplied digest also stops
   shipment. Preserve the active brief, destination and existing history.

## Closeout commands

From the wiki vault with its installed runtime, preview shipment with the verified integration SHA and UTC closure date.

```sh
node scripts/wiki.mjs brief-ship --project demo --change-id "$CHANGE" --summary "Updated guide" --shipped-commit "$SHA" --date 2026-12-26 --dry-run
```

For enforced `pre_plan` or `pre_finish` review gates, also pass `--records-root <dir>` or set `RECORDS_ROOT`. Replace `--dry-run` with `--commit` only for an authorized write. Quote YAML frontmatter scalars whenever whitespace precedes `#`, as in `next_action: "Review #42"`, so the parser preserves the full value.

Use these optional helpers only where the adopting checkout provides them in its root `scripts/` directory. They are outside the packaged skill. Supply the project's required arguments and verify authority for each operation.

- For `archive-change.mjs`, `worktree-lifecycle.mjs create` automatically links `node_modules` when primary dependencies are available. Use `worktree-lifecycle.mjs create --link-node-modules` to require the link. Verify `yaml` is available and keep the archive scope check intact.
- From the checkout root, set `CHECKOUT` to its absolute path and run `node "$CHECKOUT/scripts/check-candidate.mjs" --json` for JSON without an npm banner. For Pages parity use positional arguments in `verify-pages-parity.mjs <dir> <url> [retries] [delayMs]`.
- Use `worktree-lifecycle.mjs retire --remove-copied-node-modules --force-branch` only when both conditions apply. Include `--remove-copied-node-modules` only for a verified untracked dependency copy. Include `--force-branch` only for a verified squash merge with explicit branch deletion authority. Omit each flag independently otherwise.

For authorized runtime replacement, use `delivery-wiki upgrade --replace-runtime` with `--root <vault> --dry-run` and repeat `--replace-runtime` with `--root <vault> --preview-id <id> --confirm` for the same approved preview. In a workspace defining a `"deploy"` script, use `pnpm run deploy` only with separate deployment authority.

## Apply and read back

Preview with `brief-ship --dry-run`. If the shadow change directory is absent, shipment first redirects links to the unique sibling `openspec/changes/archive/*-<change_id>/`, then adds the verified monthly folder depth. An existing active directory wins. For missing or ambiguous targets, verify archive identity and correct the brief under the same custody before previewing again. Never choose by date alone.

1. Use the adopter's compatible `brief-ship` command under the same writer.
   Preserve the basename, original identity and brief body. Set
   `lane: shipped`, `status: shipped`, `shipped_date`, `shipped_commit`,
   `receipt_sha256`, a short verified `summary`, and the observed stage,
   head, date and next action.
   Keep the verified evidence reference. Move to the verified month and read
   back the exact committed target, receipt value and all affected fields.
2. On retry, verify the same immutable evidence and inspect both locations
   before writing. A matching shipped brief completes an exact replay. If an
   interruption leaves split placement or metadata, repair only the missing
   portion after proving a single logical identity from the retained write
   and evidence. Conflicting copies or unexpected content stop reconciliation.
   Verify the original active path is absent before claiming completion.
3. Read back the static Dataview train and shipped views. Preserve their
   source and all unrelated notes. Keep other activity notes in
   `logs/YYYY-MM/` and promote only durable decisions backed by accepted
   evidence. Reuse an existing matching entry and surface conflicting evidence.

## External contributions

Use this route only for `merge_authority: external`. Keep one writer and all normal lease and receipt checks. The writer verifies the contributor gates and independent review on the submitted SHA, then checks the open, non-draft PR, fork head, upstream repository and target branch. Pending checks, maintainer approval and review-only blocking allow handoff. A failed required check stops it.

Use `brief-move --lane contributed` from Now with `--upstream-pr https://github.com/owner/repo/pull/42 --contributed-date YYYY-MM-DD --contributed-commit FULL_SHA`. For an already reviewed submission with no allocated identity, `brief-new --lane contributed` accepts the same evidence. The offline writer records independently verified evidence. Neither command publishes or approves a PR.

For older boards follow the [manual lane migration](bootstrap-and-migration.md#add-the-contribution-lane). Existing parked briefs with parked status may retain closed PR links, dates and commits as history, including on operator projects.

On external projects, `brief-move --lane now` resumes a parked historical brief, keeping `upstream_pr` and clearing `contributed_date` and `contributed_commit`.

Keep the filename and PR URL. Resume to Now on feedback, rebase or a failed required check. Park closed unmerged or superseded work. Both moves clear the submission date and SHA. Supply fresh values on return. For shared external projects add `--online` at shipment to settle live custody. After verified integration, receipt and sibling-store archive, use `brief-ship` with the full integrated SHA and verified receipt hash. If upstream squash or rebase breaks custody, stop in Contributed until separate custody support can verify it. Never release dependencies on PR status alone.
