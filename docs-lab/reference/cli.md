# Delivery wiki CLI

Choose a command to set up or check a delivery wiki.

## Invocation

From any directory, `npx @grewety/delivery-wiki <command> ...` downloads the published package if needed and runs it without a global install. Relative paths still start in your current directory. Inside an initialized or cloned vault, use `node scripts/wiki.mjs <command> ...` from its root for runtime commands. Use bare `delivery-wiki` only if you separately installed the npm package globally.

Use `npx @grewety/delivery-wiki --version` and `npx @grewety/delivery-wiki --help` to check the installed surface. For runtime operations run inside the vault or pass `--root VAULT` where supported. Uppercase words are placeholders. Review command-specific help before any write.

| Command after `npx @grewety/delivery-wiki` | Purpose and effects |
| --- | --- |
| `init PATH` | Preview a new vault and prompt before creation |
| `project-add --root VAULT --project KEY --repository OWNER/REPO --repository-root DIR --dry-run` | Preview registration. Replace the last flag with `--confirm` for an authorized vault write |
| `project-add` with `--merge-authority external --upstream-repository OWNER/REPO [--upstream-branch BRANCH]` | Register the upstream separately from the fork |
| `brief-move --project KEY --change-id ID --lane contributed --upstream-pr URL --contributed-date YYYY-MM-DD --contributed-commit SHA --dry-run` | Preview a reviewed submission to `briefs/contributed/`. Use the same evidence for direct import with `brief-new` |
| `doctor --online` or `reconcile --online` | Inspect the upstream target and submitted head for projects with `merge_authority: external` |
| `env-probe --report` | Inspect local tooling and environment |
| `doctor --json` | Check local setup. Add `--readiness-lint` for scope warnings |
| `reconcile --change-id ID` | Compare one active brief with local Git. Use `--owner HANDLE` instead for one operator |
| `wave-plan --project KEY --max-drivers 2 --json` | Recommend eligible next briefs |
| `wave-plan --all-projects --portfolio --json` | Inspect portfolio candidates offline |
| `wave-recap --project KEY --evidence-root DIR --wave-record FILE` | Read a relative record beneath an absolute evidence root. Separate `--write-recap` and `--write-briefs` flags persist results |
| `upgrade --root VAULT --dry-run` | Preview a managed upgrade. Check the [replacement procedure](../multi-repo/delivery-wiki-and-skills.md#upgrade-an-owned-runtime) for owned scripts |

## Special cases

For [external registration](../multi-repo/zero-footprint-fork-contributions.md#register-the-fork-in-the-vault) add `--openspec-store ID` and optionally `--openspec-store-root DIR`. Use `--online` on doctor or reconcile only when remote inspection is authorized. Offline checks cannot establish fresh provider state.

Use the vault runtime for `node scripts/wiki.mjs overlap-check --project KEY ID --json`. For rotation review `wave-plan --emit-rotation --dry-run` with your project and grant parameters before authorizing any handover writes.

## Intake and reports

Run these previews at the vault root. Replace the sample project and file. Set `RECORDS_ROOT` to the verified absolute private records directory. The first command uses authorized GitHub reads through `gh`. The others work offline.

```sh
node scripts/wiki.mjs issue-intake --project sample-widget --online --json
node scripts/wiki.mjs issue-intake --project sample-widget --input sample-issues.json --json
node scripts/wiki.mjs heartbeat --all-projects --max-drivers 3 --json
node scripts/wiki.mjs portfolio-digest --all-projects --period weekly
```

- **Intake** accepts either live data or a JSON object with an `issues` array of REST rows including labels, events, comments and `last_edited_at` (null for an unedited body). Only add `--write --max-proposals 5` for authorized new vault briefs. In a claim-enabled vault set `WIKI_OPERATOR` to a rostered writer. Existing bindings remain intact. Check [approval rules](../guides/release-train-supervision.md#screen-public-issues) first.
- **Heartbeat** accepts `--project KEY` instead of all projects. Only `--online` enables provider reads. With separate vault permission, `--propose-later` stages up to three deduplicated Later notes by default. Pair it with `--max-proposals N` to change the limit. Security observations require human review.
- **Digest** reports measured outcomes over the UTC day or seven dates through today. Select `--period daily` or `--since YYYY-MM-DD` for a different window. Use `--json` for structured output. Only an authorized `--write` updates the dated portfolio digest in the vault logs.

Writes leave changes uncommitted. Review and commit under vault authority or use a linked vault worktree. A dirty primary checkout stops the next heartbeat. See [scheduling](../multi-repo/delivery-wiki-and-skills.md#schedule-a-read-only-check) for interpreting the result.
