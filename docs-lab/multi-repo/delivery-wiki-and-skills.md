# Connect a delivery wiki

Use a Markdown vault to coordinate repositories while each change keeps its own plan and progress.

From any directory, `npx @grewety/delivery-wiki <command> ...` downloads the published package if needed and runs it without a global install. Relative paths still start in your current directory. Inside an initialized or cloned vault, use `node scripts/wiki.mjs <command> ...` from its root for runtime commands. Use bare `delivery-wiki` only if you separately installed the npm package globally.

## Register a product

After [bootstrapping the vault](../start/installation.md#bootstrap-a-delivery-wiki), open its primary checkout. Replace paths and repository names with your own. For a foreign project, use the [external registration procedure](zero-footprint-fork-contributions.md) instead.

```sh
node scripts/wiki.mjs project-add --root . --project acme-notes --repository example/acme-notes --repository-root /work/acme-notes --dry-run
```

Check the remote, checkout and proposed vault files. With separate vault write authority repeat with `--confirm` in place of `--dry-run`. For in-repo adoption verify reciprocal pointers including the ignored product `_meta/local.md` under separate product authority. Check ignore rules and ensure private paths remain untracked. Run `node scripts/wiki.mjs doctor` and `node scripts/wiki.mjs reconcile` from the vault.

## Private vault example

At the vault root run `node scripts/wiki.mjs env-probe --root . --json` privately. Match the remote and canonical checkout to the approved registration. The first block shows the frontmatter of the gitignored `_meta/local.md` followed by a sample body below. Preserve existing frontmatter byte for byte during body edits, including a one-line JSON projects list. Let `project-add` manage bindings.

```yaml
---
projects:
  - repository: example/acme-notes
    project_key: acme-notes
    project_path: projects/acme-notes
    repository_root: "/work/acme-notes"
---
```

Replace these synthetic values with verified observations. Use only one approved policy per project. Choose `orca-managed` for Orca ownership or `external-adr005` for externally managed worktrees.

```text
# Private delivery environment

## Project Checkouts
- acme-notes uses /work/acme-notes. Reciprocal pointer pending.

## Runtime State, Config & Worktrees
- Config /work/runtime/config/openspec-delivery
- State /work/runtime/state/openspec-delivery/acme-notes
- Worktrees /work/runtime/cache/openspec-delivery/acme-notes/worktrees

## Local Host CLIs & Multiplexers
- Node 22.20.0, Git 2.49.0, OpenSpec 2.4.1.
- codex and claude found, versions pending. agy and Orca missing.

## Role-Based Agent & Model Routing
- Proposed Driver Codex, independent reviewer Claude, model pins pending.
- Antigravity (agy) disabled pending selection and qualification.

## Workspace & Worktree Policy
- Wiki workspace uses the primary checkout.
- acme-notes: external-adr005

## Provisioned & Pending on This Host
- Verify the product pointer and qualify clients before dispatch.

## Async Decision Gate & Orchestrator
- Terminal only. Supervisor profile pending.
```

### Private note setup prompt

```text
Inspect the vault and product read-only. Report the verified checkout and missing tools privately. Preview project-add with --dry-run. Show a separate diff per root and request explicit approval for each. Before writing _meta/local.md require git check-ignore --quiet -- _meta/local.md to succeed and git ls-files --stage -- _meta/local.md to succeed with empty output in that root. Stop on links, changed inputs or tracked files. Preserve the binding during body edits. Never stage the note or include credentials. Recheck after writing.
```

## Move a brief through the lanes

Start the Supervisor in the vault. The operations bundle provides **wiki-delivery-sync** for durable briefs and **release-train-supervisor** for dispatch. Each Driver uses the development bundle, with separate orchestration for independent review and optional intent-driven testing for executable examples.

| Lane | What the wiki records |
| --- | --- |
| `briefs/later/` | Ideas awaiting prioritization |
| `briefs/next/` | Candidates with scope, dependencies and a full identity |
| `briefs/now/` | Active custody, assigned worktree and last verified checkpoint |
| `briefs/shipped/` | Closure backed by integrated evidence, receipt and archive |

Keep one authorized writer per brief. Record implementation progress only in the change’s OpenSpec `tasks.md`. A stale checkpoint requires reconciliation before another dispatch.

## Check parallel work

Run these read-only checks in the vault. Substitute two actual change IDs.

```sh
node scripts/wiki.mjs wave-plan --project acme-notes --json
node scripts/wiki.mjs overlap-check --project acme-notes CHANGE_A CHANGE_B --json
```

Separate Drivers into linked worktrees and resolve shared scope first. For explicitly approved `parallel_companions` use the project’s conflict playbook and verify both contributions survive. Recheck the new HEAD after rebase. Close with the [seven-question retrospective](../guides/release-train-supervision.md#close-and-rotate) and a `wave-recap` evidence check.

## Upgrade an owned runtime

Run `npx @grewety/delivery-wiki upgrade --replace-runtime --root . --dry-run` from the vault using the reviewed distribution. Inspect the managed file list, baseline and customization warnings. Only for verified ownership and explicit replacement authority run `npx @grewety/delivery-wiki upgrade --replace-runtime --root . --confirm --preview-id PREVIEW_ID`. Check the diff and rerun doctor. Preserve unmanaged notes. Legacy baseline establishment and adoption each require their own preview.
